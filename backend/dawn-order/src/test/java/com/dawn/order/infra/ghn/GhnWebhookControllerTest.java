package com.dawn.order.infra.ghn;

import com.dawn.order.port.out.SubOrderRepository;
import com.dawn.order.statemachine.SubOrderStateMachine;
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
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class GhnWebhookControllerTest {

    private static final String SECRET = "test-ghn-webhook-secret";

    private SubOrderRepository subOrderRepository;
    private SubOrderStateMachine stateMachine;
    private GhnWebhookController controller;

    @BeforeEach
    void setUp() {
        subOrderRepository = mock(SubOrderRepository.class);
        stateMachine = mock(SubOrderStateMachine.class);
        controller = new GhnWebhookController(subOrderRepository, stateMachine, new ObjectMapper());
        ReflectionTestUtils.setField(controller, "webhookSecret", SECRET);
    }

    @Test
    void rejectsMissingSignatureWhenSecretConfigured() {
        byte[] body = "{\"OrderCode\":\"GHN123\",\"Status\":\"delivered\"}".getBytes(StandardCharsets.UTF_8);

        ResponseEntity<Void> resp = controller.onWebhook(body, null);

        assertEquals(HttpStatus.UNAUTHORIZED, resp.getStatusCode());
        verifyNoInteractions(subOrderRepository);
    }

    @Test
    void rejectsInvalidSignatureWhenSecretConfigured() {
        byte[] body = "{\"OrderCode\":\"GHN123\",\"Status\":\"delivered\"}".getBytes(StandardCharsets.UTF_8);

        ResponseEntity<Void> resp = controller.onWebhook(body, "deadbeef");

        assertEquals(HttpStatus.UNAUTHORIZED, resp.getStatusCode());
        verifyNoInteractions(subOrderRepository);
    }

    @Test
    void acceptsValidHmacSha256Signature() throws Exception {
        byte[] body = "{\"OrderCode\":\"GHN123\",\"Status\":\"delivered\"}".getBytes(StandardCharsets.UTF_8);
        String sig = hmacSha256Hex(body, SECRET);
        when(subOrderRepository.findByTrackingCode("GHN123")).thenReturn(List.of());

        ResponseEntity<Void> resp = controller.onWebhook(body, sig);

        assertEquals(HttpStatus.OK, resp.getStatusCode());
        verify(subOrderRepository).findByTrackingCode("GHN123");
    }

    private static String hmacSha256Hex(byte[] body, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(body));
    }
}
