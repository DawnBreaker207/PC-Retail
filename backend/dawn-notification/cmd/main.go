package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"dawn-notification/internal/config"
	"dawn-notification/internal/consumer"
	"dawn-notification/internal/db"
	"dawn-notification/internal/handler"
	"dawn-notification/internal/mailer"
	"dawn-notification/internal/repository"
	"dawn-notification/internal/service"
	"dawn-notification/internal/templates"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))

	cfg, err := config.Load()
	if err != nil {
		slog.Error("config load failed", "err", err)
		os.Exit(1)
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// --- Database ---
	pool, err := db.New(ctx, cfg.DBConnStr)
	if err != nil {
		slog.Error("db connect failed", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := db.Migrate(ctx, pool); err != nil {
		slog.Error("db migration failed", "err", err)
		os.Exit(1)
	}
	slog.Info("db migrations applied")

	// --- Dependencies ---
	notifRepo := repository.NewNotificationRepo(pool)
	idempRepo := repository.NewIdempotencyRepo(pool)
	dltRepo := repository.NewDeadLetterRepo(pool)

	tplEngine, err := templates.New()
	if err != nil {
		slog.Error("template engine init failed", "err", err)
		os.Exit(1)
	}

	m := mailer.New(cfg.MailHost, cfg.MailPort, cfg.MailUser, cfg.MailPass, cfg.MailFrom)
	svc := service.NewNotificationService(notifRepo, dltRepo, m, tplEngine)

	notifConsumer := consumer.NewNotificationConsumer(svc, idempRepo, dltRepo)
	orderConsumer := consumer.NewOrderConsumer(svc, idempRepo, dltRepo)

	// --- Kafka consumers (each in its own goroutine) ---
	go func() {
		consumer.StartConsumer(ctx, cfg.KafkaBootstrap, "notification-events", "dawn-notification", notifConsumer.Handle)
	}()
	go func() {
		consumer.StartConsumer(ctx, cfg.KafkaBootstrap, "order-events", "dawn-notification-order", orderConsumer.HandleOrder)
	}()
	go func() {
		consumer.StartConsumer(ctx, cfg.KafkaBootstrap, "payment-events", "dawn-notification-payment", orderConsumer.HandlePayment)
	}()

	// --- Retry scheduler: every 5 minutes ---
	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if err := svc.RetryFailed(ctx); err != nil {
					slog.Error("retry scheduler error", "err", err)
				}
			}
		}
	}()

	// --- HTTP server ---
	mux := http.NewServeMux()
	adminHandler := handler.NewAdminHandler(notifRepo, svc)
	adminHandler.RegisterRoutes(mux)

	srv := &http.Server{
		Addr:         ":" + cfg.ServerPort,
		Handler:      mux,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 10 * time.Second,
	}

	go func() {
		slog.Info("http server started", "port", cfg.ServerPort)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("http server error", "err", err)
		}
	}()

	// --- Graceful shutdown ---
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGTERM, syscall.SIGINT)
	<-quit
	slog.Info("shutdown signal received")

	cancel() // stop Kafka consumers and scheduler

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer shutdownCancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("http server shutdown error", "err", err)
	}
	slog.Info("shutdown complete")
}
