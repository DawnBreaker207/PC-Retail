package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"dawn-gateway/internal/config"
	"dawn-gateway/internal/jwks"
	"dawn-gateway/internal/middleware"
	"dawn-gateway/internal/proxy"

	"github.com/redis/go-redis/v9"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	cfg := config.Load()

	// Connect to Redis (Valkey in this cluster)
	rdb := redis.NewClient(&redis.Options{
		Addr:         cfg.RedisAddr,
		DialTimeout:  5 * time.Second,
		ReadTimeout:  3 * time.Second,
		WriteTimeout: 3 * time.Second,
	})
	ctx := context.Background()
	if err := rdb.Ping(ctx).Err(); err != nil {
		slog.Error("Redis connection failed", "addr", cfg.RedisAddr, "err", err)
		os.Exit(1)
	}
	slog.Info("Redis connected", "addr", cfg.RedisAddr)

	// Fetch JWKS from dawn-auth with retry (auth may still be starting up)
	var verifier *jwks.Verifier
	var err error
	for i := 1; i <= 10; i++ {
		verifier, err = jwks.New(ctx, cfg.JwksURI)
		if err == nil {
			break
		}
		slog.Warn("JWKS fetch failed, retrying", "attempt", i, "uri", cfg.JwksURI, "err", err)
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		slog.Error("Failed to fetch JWKS after 10 retries — cannot verify tokens", "err", err)
		os.Exit(1)
	}

	// Refresh JWKS in background every 10 minutes so rotated keys work without restart
	refreshCtx, cancelRefresh := context.WithCancel(ctx)
	defer cancelRefresh()
	go verifier.RefreshLoop(refreshCtx, 10*time.Minute)

	// Build router (upstream proxy table + rate limiters)
	router := proxy.NewRouter(cfg, rdb)

	// Wrap router with auth middleware (JWT verify + header strip + host validation)
	authMiddleware := middleware.NewAuthMiddleware(verifier, rdb, cfg.AllowedHosts)
	handler := authMiddleware.Handle(router)

	srv := &http.Server{
		Addr:         ":" + cfg.ServerPort,
		Handler:      handler,
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 60 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	// Start server in goroutine; block until shutdown signal
	done := make(chan os.Signal, 1)
	signal.Notify(done, syscall.SIGTERM, syscall.SIGINT)

	go func() {
		slog.Info("gateway listening", "port", cfg.ServerPort)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("server error", "err", err)
			os.Exit(1)
		}
	}()

	<-done
	slog.Info("shutdown signal received")
	cancelRefresh()

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("graceful shutdown failed", "err", err)
		os.Exit(1)
	}
	slog.Info("gateway stopped")
}
