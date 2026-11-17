package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	ServerPort     string
	DBConnStr      string
	KafkaBootstrap []string
	MailHost       string
	MailPort       int
	MailUser       string
	MailPass       string
	MailFrom       string
}

func Load() (*Config, error) {
	dbUser := getEnv("DB_USER", "admin")
	dbPass := os.Getenv("DB_PASS")
	dbHost := getEnv("DB_HOST", "postgres")
	dbPort := getEnv("DB_PORT", "5432")
	dbName := getEnv("DB_NAME", "dawn_notification_db")

	var connStr string
	if rawURL := os.Getenv("DB_URL"); rawURL != "" {
		// Convert JDBC URL: jdbc:postgresql://host:port/db?params
		// to pgx DSN: postgresql://user:pass@host:port/db
		stripped := strings.TrimPrefix(rawURL, "jdbc:")
		// Remove query params for pgx (pgx handles them separately)
		if idx := strings.Index(stripped, "?"); idx != -1 {
			stripped = stripped[:idx]
		}
		// Inject credentials — JDBC URL has no user:pass in host part
		stripped = strings.Replace(stripped, "://", fmt.Sprintf("://%s:%s@", dbUser, dbPass), 1)
		connStr = stripped
	} else {
		connStr = fmt.Sprintf("postgresql://%s:%s@%s:%s/%s", dbUser, dbPass, dbHost, dbPort, dbName)
	}

	mailPort, _ := strconv.Atoi(getEnv("MAIL_PORT", "587"))
	mailUser := os.Getenv("MAIL_USER")

	kafkaRaw := getEnv("KAFKA_BOOTSTRAP_SERVERS", "kafka:9092")
	var brokers []string
	for _, b := range strings.Split(kafkaRaw, ",") {
		if t := strings.TrimSpace(b); t != "" {
			brokers = append(brokers, t)
		}
	}

	return &Config{
		ServerPort:     getEnv("SERVER_PORT", "8090"),
		DBConnStr:      connStr,
		KafkaBootstrap: brokers,
		MailHost:       getEnv("MAIL_HOST", "smtp.gmail.com"),
		MailPort:       mailPort,
		MailUser:       mailUser,
		MailPass:       os.Getenv("MAIL_PASS"),
		MailFrom:       mailUser,
	}, nil
}

func getEnv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
