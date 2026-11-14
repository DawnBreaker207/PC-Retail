package com.dawn.gateway.config;

import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;

@Configuration
public class RateLimiterConfig {

    /**
     * Resolves the rate limit key:
     * 1. For sensitive auth endpoints (login, OTP), always use client IP to prevent brute force.
     * 2. If user ID is passed via header (forwarded by JwtAuthFilter), use user:ID.
     * 3. If Authorization Bearer token exists, use token snippet.
     * 4. Otherwise fallback to client IP (extracting from X-Forwarded-For first IP if present).
     */
    @Bean
    @Primary
    public KeyResolver userKeyResolver() {
        return exchange -> {
            String path = exchange.getRequest().getURI().getPath();
            if (path != null && (path.startsWith("/api/v1/auth/login") || path.startsWith("/api/v1/auth/otp"))) {
                return Mono.just("ip:" + extractClientIp(exchange));
            }

            String userId = exchange.getRequest().getHeaders().getFirst("X-User-Id");
            if (userId != null && !userId.isBlank()) {
                return Mono.just("user:" + userId);
            }
            String auth = exchange.getRequest().getHeaders().getFirst("Authorization");
            if (auth != null && auth.startsWith("Bearer ") && auth.length() > 15) {
                return Mono.just("token:" + auth.substring(7, Math.min(auth.length(), 25)));
            }
            String ip = extractClientIp(exchange);
            return Mono.just("ip:" + ip);
        };
    }

    private String extractClientIp(ServerWebExchange exchange) {
        String xForwardedFor = exchange.getRequest().getHeaders().getFirst("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isBlank()) {
            String clientIp = xForwardedFor.split(",")[0].trim();
            if (!clientIp.isEmpty()) {
                return clientIp;
            }
        }
        InetSocketAddress remoteAddress = exchange.getRequest().getRemoteAddress();
        if (remoteAddress != null && remoteAddress.getAddress() != null) {
            return remoteAddress.getAddress().getHostAddress();
        }
        return "anonymous";
    }

    /**
     * Default Redis Rate Limiter:
     * replenishRate: 100 req/sec
     * burstCapacity: 200 req
     */
    @Bean
    @Primary
    public RedisRateLimiter standardRateLimiter() {
        return new RedisRateLimiter(100, 200, 1);
    }

    /**
     * Strict Rate Limiter for checkout and auth sensitive endpoints:
     * replenishRate: 30 req/sec
     * burstCapacity: 60 req
     */
    @Bean
    public RedisRateLimiter strictRateLimiter() {
        return new RedisRateLimiter(30, 60, 1);
    }

    /**
     * Strict Rate Limiter for login and OTP endpoints:
     * replenishRate: 5 req/sec
     * burstCapacity: 10 req
     */
    @Bean
    public RedisRateLimiter authRateLimiter() {
        return new RedisRateLimiter(5, 10, 1);
    }
}
