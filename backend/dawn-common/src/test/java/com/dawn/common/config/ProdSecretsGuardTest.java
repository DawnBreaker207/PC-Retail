package com.dawn.common.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProdSecretsGuardTest {

    @Test
    void rejectsDefaultDevInternalTokenInProd() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("app.internal.token", ProdSecretsGuard.DEFAULT_DEV_INTERNAL_TOKEN);

        ProdSecretsGuard guard = new ProdSecretsGuard(env);

        assertThatThrownBy(() -> guard.run(null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("INTERNAL_TOKEN");
    }

    @Test
    void rejectsBlankWebhookSecretWhenPropertyDeclared() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("app.internal.token", "strong-prod-token-123456")
                .withProperty("app.ghn.webhook-secret", "")
                .withProperty("app.shipping.webhook-secret", "   ");

        ProdSecretsGuard guard = new ProdSecretsGuard(env);

        assertThatThrownBy(() -> guard.run(null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("GHN_WEBHOOK_SECRET")
                .hasMessageContaining("SHIPPING_WEBHOOK_SECRET");
    }

    @Test
    void passesWhenAllDeclaredSecretsAreStrong() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("app.internal.token", "strong-prod-token-123456")
                .withProperty("app.ghn.webhook-secret", "ghn-secret-xyz")
                .withProperty("app.shipping.webhook-secret", "shipping-secret-abc");

        ProdSecretsGuard guard = new ProdSecretsGuard(env);

        assertThatCode(() -> guard.run(null)).doesNotThrowAnyException();
    }
}
