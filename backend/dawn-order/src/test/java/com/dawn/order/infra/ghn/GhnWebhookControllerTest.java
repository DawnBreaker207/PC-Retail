package com.dawn.order.infra.ghn;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class GhnWebhookControllerTest {

    private static final String SECRET = "test-ghn-webhook-secret";

    private GhnWebhookService ghnWebhookService;
    private GhnWebhookController controller;

    @BeforeEach
    void setUp() {
        ghnWebhookService = mock(GhnWebhookService.class);
        controller = new GhnWebhookController(ghnWebhookService, new ObjectMapper());
        ReflectionTestUtils.setField(controller, "webhookSecret", SECRET);
    }

    @Test
    void rejectsMissingSignatureWhenSecretConfigured() {
        byte[] body = "{\"OrderCode\":\"GHN123\",\"Status\":\"delivered\"}".getBytes(StandardCharsets.UTF_8);

        ResponseEntity<Void> resp = controller.onWebhook(body, null);

        assertEquals(HttpStatus.UNAUTHORIZED, resp.getStatusCode());
        verifyNoInteractions(ghnWebhookService);
    }

    @Test
    void rejectsInvalidSignatureWhenSecretConfigured() {
        byte[] body = "{\"OrderCode\":\"GHN123\",\"Status\":\"delivered\"}".getBytes(StandardCharsets.UTF_8);

        ResponseEntity<Void> resp = controller.onWebhook(body, "deadbeef");

        assertEquals(HttpStatus.UNAUTHORIZED, resp.getStatusCode());
        verifyNoInteractions(ghnWebhookService);
    }

    @Test
    void acceptsValidHmacSha256Signature() throws Exception {
        byte[] body = "{\"OrderCode\":\"GHN123\",\"Status\":\"delivered\"}".getBytes(StandardCharsets.UTF_8);
        String sig = hmacSha256Hex(body, SECRET);

        ResponseEntity<Void> resp = controller.onWebhook(body, sig);

        assertEquals(HttpStatus.OK, resp.getStatusCode());
        verify(ghnWebhookService).processStatusUpdate("GHN123", "delivered");
    }

    private static String hmacSha256Hex(byte[] body, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body));
    }
}
