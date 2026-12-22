package config

import (
	"fmt"
	"os"
	"strings"
)

type Config struct {
	ServerPort             string
	RedisAddr              string
	JwksURI                string
	AuthServiceURL         string
	OrderServiceURL        string
	InventoryServiceURL    string
	PaymentServiceURL      string
	CatalogServiceURL      string
	NotificationServiceURL string
	FrontendURL            string
	UserServiceURL         string
	AIServiceURL           string
	SeaweedFSURL           string
	AllowedHosts           []string // extra hosts from ALLOWED_HOSTS env var (comma-separated)
}

func Load() *Config {
	authURL := getenv("AUTH_SERVICE_URL", "http://dawn-auth:8085")
	jwksURI := getenv("JWKS_URI", fmt.Sprintf("%s/api/v1/auth/jwks", authURL))

	redisHost := getenv("REDIS_HOST", "valkey")
	redisPort := getenv("REDIS_PORT", "6379")

	var extraHosts []string
	if v := os.Getenv("ALLOWED_HOSTS"); v != "" {
		for _, h := range strings.Split(v, ",") {
			if t := strings.TrimSpace(h); t != "" {
				extraHosts = append(extraHosts, t)
			}
		}
	}

	return &Config{
		ServerPort:             getenv("SERVER_PORT", "8080"),
		RedisAddr:              fmt.Sprintf("%s:%s", redisHost, redisPort),
		JwksURI:                jwksURI,
		AuthServiceURL:         authURL,
		OrderServiceURL:        getenv("ORDER_SERVICE_URL", "http://dawn-order:8081"),
		InventoryServiceURL:    getenv("INVENTORY_SERVICE_URL", "http://dawn-inventory:8082"),
		PaymentServiceURL:      getenv("PAYMENT_SERVICE_URL", "http://dawn-payment:8083"),
		CatalogServiceURL:      getenv("CATALOG_SERVICE_URL", "http://dawn-catalog:8084"),
		NotificationServiceURL: getenv("NOTIFICATION_SERVICE_URL", "http://dawn-order:8081"),
		FrontendURL:            getenv("FRONTEND_URL", "http://dawn-frontend:4000"),
		UserServiceURL:         getenv("USER_SERVICE_URL", "http://dawn-user:8086"),
		AIServiceURL:           getenv("AI_SERVICE_URL", "http://dawn-ai:8087"),
		SeaweedFSURL:           getenv("SEAWEEDFS_URL", "http://seaweedfs:8333"),
		AllowedHosts:           extraHosts,
	}
}

func getenv(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
