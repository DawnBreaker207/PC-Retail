package com.dawn.gateway.security;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Edge policy: block internal/actuator paths, verify the Bearer token on
 * protected routes, validate Host headers to prevent Host Poisoning/SSRF,
 * check distributed token revocation/blacklist in Redis, propagate X-Correlation-Id,
 * and forward the identity to downstream services.
 */
@Slf4j
@Component
public class JwtAuthFilter implements GlobalFilter, Ordered {

    private static final Set<String> DEFAULT_ALLOWED_HOSTS = Set.of(
            "localhost",
            "127.0.0.1",
            "::1",
            "0.0.0.0",
            "host.docker.internal",
            "gateway",
            "dawn-gateway",
            "web",
            "frontend",
            "pcretail.com",
            "pc-retail.com"
    );

    private static final List<String> PUBLIC_PATHS = List.of(
            "/api/v1/auth/**",
            "/api/v1/brands", "/api/v1/brands/**",
            "/api/v1/categories", "/api/v1/categories/**",
            "/api/v1/skus", "/api/v1/skus/**",
            "/api/v1/stores", "/api/v1/stores/**",
            "/api/v1/installment/**",
            "/api/v1/builder/**",
            "/api/v1/articles", "/api/v1/articles/**",
            "/api/v1/ai/**",
            "/api/v1/promotion/**",
            "/api/v1/cart/guest",
            "/api/v1/cart/guest/**",
            "/api/v1/orders/guest-checkout",
            "/api/v1/payments/callback/**",
            "/api/v1/payments/webhook/**",
            "/api/v1/ratings/**",
            "/api/v1/recommendations/**",
            "/pc-retail/**",
            "/ws/**");

    private static final AntPathMatcher PATH_MATCHER = new AntPathMatcher();

    private final ReactiveJwtDecoder jwtDecoder;
    private final ReactiveStringRedisTemplate redisTemplate;

    @Value("${app.security.allowed-hosts:}")
    private List<String> configuredAllowedHosts;

    @Autowired
    public JwtAuthFilter(ReactiveJwtDecoder jwtDecoder,
                         @Autowired(required = false) ReactiveStringRedisTemplate redisTemplate) {
        this.jwtDecoder = jwtDecoder;
        this.redisTemplate = redisTemplate;
    }

    public JwtAuthFilter(ReactiveJwtDecoder jwtDecoder) {
        this(jwtDecoder, null);
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        // Distributed Tracing: Extract or generate X-Correlation-Id
        String incomingCorrelationId = exchange.getRequest().getHeaders().getFirst("X-Correlation-Id");
        String correlationId = (incomingCorrelationId != null && !incomingCorrelationId.isBlank())
                ? incomingCorrelationId
                : UUID.randomUUID().toString();

        exchange.getResponse().getHeaders().set("X-Correlation-Id", correlationId);
        exchange.getResponse().beforeCommit(() -> {
            exchange.getResponse().getHeaders().set("X-Correlation-Id", correlationId);
            return Mono.empty();
        });

        // Validate Host and X-Forwarded-Host to defend against Host-Header Poisoning & SSRF
        if (!validateHostHeaders(exchange)) {
            log.warn("Rejected suspicious host header from remote: {}", exchange.getRequest().getRemoteAddress());
            return reject(exchange, HttpStatus.BAD_REQUEST, "Invalid or untrusted Host header");
        }

        String path = exchange.getRequest().getURI().getPath();
        if (path.startsWith("/api/v1/internal/") ||
                (path.startsWith("/actuator") && !path.startsWith("/actuator/health") && !path.startsWith("/actuator/prometheus"))) {
            return reject(exchange, HttpStatus.NOT_FOUND, "Not found");
        }
        if (path.startsWith("/actuator/health") || path.startsWith("/actuator/prometheus")) {
            return chain.filter(exchange);
        }

        ServerHttpRequest.Builder request = exchange.getRequest().mutate()
                .header("X-Correlation-Id", correlationId)
                .headers(headers -> {
                    headers.remove("X-User-Id");
                    headers.remove("X-User-Role");
                    headers.remove("X-User-Roles");
                    headers.remove("Origin");
                });

        boolean preflight = HttpMethod.OPTIONS.equals(exchange.getRequest().getMethod());
        if (preflight || isPublic(path)) {
            return chain.filter(exchange.mutate().request(request.build()).build());
        }

        String token = bearer(exchange.getRequest());
        if (token == null) {
            return reject(exchange, HttpStatus.UNAUTHORIZED, "Missing access token");
        }

        return jwtDecoder.decode(token)
                .onErrorMap(JwtException.class, InvalidTokenException::new)
                .flatMap(jwt -> isBlacklisted(token, jwt).flatMap(revoked -> {
                    if (revoked) {
                        log.debug("Rejected blacklisted access token on {}", path);
                        return reject(exchange, HttpStatus.UNAUTHORIZED, "Access token has been revoked");
                    }
                    Object userId = jwt.getClaim("id");
                    String role = jwt.getClaimAsString("role");
                    if (userId != null) {
                        request.header("X-User-Id", String.valueOf(userId));
                    }
                    if (role != null) {
                        request.header("X-User-Role", role);
                    }
                    return chain.filter(exchange.mutate().request(request.build()).build());
                }))
                .onErrorResume(InvalidTokenException.class, e -> {
                    log.debug("Rejected access token on {}: {}", path, e.getCause().getMessage());
                    return reject(exchange, HttpStatus.UNAUTHORIZED, "Invalid or expired access token");
                });
    }

    private Mono<Boolean> isBlacklisted(String token, Jwt jwt) {
        if (redisTemplate == null) {
            return Mono.just(false);
        }
        String tokenHash = sha256(token);
        Object userIdObj = jwt.getClaim("id");
        Long userId = null;
        if (userIdObj instanceof Number) {
            userId = ((Number) userIdObj).longValue();
        } else if (userIdObj instanceof String) {
            try {
                userId = Long.parseLong((String) userIdObj);
            } catch (NumberFormatException ignored) {}
        }
        Instant issuedAt = jwt.getIssuedAt();
        final Long finalUserId = userId;

        return redisTemplate.hasKey("jwt:blacklist:" + token)
                .flatMap(blacklisted -> {
                    if (Boolean.TRUE.equals(blacklisted)) return Mono.just(true);
                    return redisTemplate.hasKey("auth:blacklist:" + tokenHash);
                })
                .flatMap(blacklisted -> {
                    if (Boolean.TRUE.equals(blacklisted)) return Mono.just(true);
                    if (finalUserId == null) return Mono.just(false);
                    return redisTemplate.opsForValue().get("user:revoked_at:" + finalUserId)
                            .map(revokedAtStr -> {
                                try {
                                    long revokedAt = Long.parseLong(revokedAtStr);
                                    return issuedAt != null && issuedAt.toEpochMilli() < revokedAt;
                                } catch (Exception e) {
                                    return false;
                                }
                            })
                            .defaultIfEmpty(false);
                })
                .onErrorReturn(false);
    }

    private static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            return input;
        }
    }

    private boolean validateHostHeaders(ServerWebExchange exchange) {
        List<String> hostHeaders = exchange.getRequest().getHeaders().get(HttpHeaders.HOST);
        if (hostHeaders != null && hostHeaders.size() > 1) {
            return false;
        }

        String host = exchange.getRequest().getHeaders().getFirst(HttpHeaders.HOST);
        if (host != null && !isAllowedHost(host)) {
            return false;
        }

        List<String> forwardedHosts = exchange.getRequest().getHeaders().get("X-Forwarded-Host");
        if (forwardedHosts != null) {
            for (String fHost : forwardedHosts) {
                if (fHost != null && !fHost.isBlank()) {
                    for (String part : fHost.split(",")) {
                        if (!isAllowedHost(part.trim())) {
                            return false;
                        }
                    }
                }
            }
        }
        return true;
    }

    private boolean isAllowedHost(String rawHost) {
        if (rawHost == null || rawHost.isBlank()) {
            return false;
        }
        String cleanHost = rawHost.trim().toLowerCase();
        // Remove port
        if (cleanHost.startsWith("[")) {
            int idx = cleanHost.indexOf(']');
            if (idx != -1) {
                cleanHost = cleanHost.substring(1, idx);
            }
        } else if (cleanHost.contains(":")) {
            cleanHost = cleanHost.split(":")[0];
        }

        // Reject control chars, whitespace, path traversal, injection
        if (cleanHost.contains("/") || cleanHost.contains("\\") || cleanHost.contains("@")
                || cleanHost.contains("\r") || cleanHost.contains("\n") || cleanHost.contains(" ")) {
            return false;
        }

        if (DEFAULT_ALLOWED_HOSTS.contains(cleanHost)) {
            return true;
        }
        if (cleanHost.endsWith(".pcretail.com") || cleanHost.endsWith(".pc-retail.com") || cleanHost.endsWith(".local")) {
            return true;
        }
        if (configuredAllowedHosts != null) {
            for (String allowed : configuredAllowedHosts) {
                if (allowed == null || allowed.isBlank()) continue;
                String allowedClean = allowed.trim().toLowerCase();
                if (allowedClean.startsWith("*.") && cleanHost.endsWith(allowedClean.substring(1))) {
                    return true;
                }
                if (cleanHost.equals(allowedClean)) {
                    return true;
                }
            }
        }
        return false;
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 10;
    }

    private static boolean isPublic(String path) {
        return PUBLIC_PATHS.stream().anyMatch(pattern -> PATH_MATCHER.match(pattern, path));
    }

    private static String bearer(ServerHttpRequest request) {
        String header = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        return header != null && header.startsWith("Bearer ") ? header.substring(7) : null;
    }

    private static Mono<Void> reject(ServerWebExchange exchange, HttpStatus status, String message) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        if (response.getHeaders().getFirst("X-Correlation-Id") == null) {
            String correlationId = exchange.getRequest().getHeaders().getFirst("X-Correlation-Id");
            if (correlationId == null || correlationId.isBlank()) {
                correlationId = UUID.randomUUID().toString();
            }
            response.getHeaders().set("X-Correlation-Id", correlationId);
        }
        String body = "{\"code\":" + status.value() + ",\"message\":\"" + message + "\"}";
        return response.writeWith(Mono.just(
                response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8))));
    }

    private static final class InvalidTokenException extends RuntimeException {
        private InvalidTokenException(JwtException cause) {
            super(cause);
        }

        @Override
        public synchronized JwtException getCause() {
            return (JwtException) super.getCause();
        }
    }
}
