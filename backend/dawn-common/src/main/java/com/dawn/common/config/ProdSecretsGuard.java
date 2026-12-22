package com.dawn.common.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Fail-fast startup check for the {@code prod} profile.
 * Ensures known development fallback secrets are never left active in production.
 */
@Component
@Profile("prod")
@RequiredArgsConstructor
@Slf4j
public class ProdSecretsGuard implements ApplicationRunner {

    static final String DEFAULT_DEV_INTERNAL_TOKEN = "dawn-internal-secret";

    private final Environment environment;

    @Override
    public void run(ApplicationArguments args) {
        List<String> violations = new ArrayList<>();

        String internalToken = environment.getProperty("app.internal.token");
        if (internalToken != null && (internalToken.isBlank() || DEFAULT_DEV_INTERNAL_TOKEN.equals(internalToken))) {
            violations.add("app.internal.token (INTERNAL_TOKEN) must be set to a strong non-default value in prod");
        }

        checkWebhookSecretIfDeclared("app.ghn.webhook-secret", "GHN_WEBHOOK_SECRET", violations);
        checkWebhookSecretIfDeclared("app.shipping.webhook-secret", "SHIPPING_WEBHOOK_SECRET", violations);

        if (!violations.isEmpty()) {
            String message = "Production startup blocked due to insecure configuration: "
                    + String.join("; ", violations);
            log.error(message);
            throw new IllegalStateException(message);
        }
        log.info("ProdSecretsGuard passed");
    }

    private void checkWebhookSecretIfDeclared(String property, String envName, List<String> violations) {
        if (environment.containsProperty(property)) {
            String val = environment.getProperty(property);
            if (val == null || val.isBlank()) {
                violations.add(property + " (" + envName + ") must not be blank in prod");
            }
        }
    }
}
