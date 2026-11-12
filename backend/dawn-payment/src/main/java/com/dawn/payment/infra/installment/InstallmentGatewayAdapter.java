package com.dawn.payment.infra.installment;

import com.dawn.payment.dto.CreatePaymentResult;
import com.dawn.payment.dto.PaymentDto;
import com.dawn.payment.entity.Payment;
import com.dawn.payment.entity.enums.InstallmentProvider;
import com.dawn.payment.entity.enums.PaymentMethod;
import com.dawn.payment.entity.enums.PaymentResultStatus;
import com.dawn.payment.infra.gateway.PaymentGateway;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
@EnableConfigurationProperties(InstallmentProperties.class)
public class InstallmentGatewayAdapter implements PaymentGateway {

    private final InstallmentProperties props;

    @Override
    public PaymentMethod supportedMethod() {
        return PaymentMethod.INSTALLMENT;
    }

    @Override
    public CreatePaymentResult createPayment(Payment payment) {
        InstallmentProvider provider = payment.getInstallmentProvider();
        InstallmentProperties.ProviderConfig config = providerConfig(provider);

        String url = config.portalUrl()
                + "?ref=" + payment.getId()
                + "&amount=" + payment.getAmount().longValue()
                + "&months=" + (payment.getInstallmentMonths() != null ? payment.getInstallmentMonths() : 12)
                + "&provider=" + provider.name();

        log.info("Installment payment created: paymentId={} provider={} months={}",
                payment.getId(), provider, payment.getInstallmentMonths());
        return new CreatePaymentResult(payment.getId(), url);
    }

    @Override
    public PaymentDto processCallback(Long paymentId, Map<String, String> params) {
        String status = params.getOrDefault("status", "PENDING");
        PaymentResultStatus resultStatus = "APPROVED".equalsIgnoreCase(status)
                ? PaymentResultStatus.COMPLETED
                : "REJECTED".equalsIgnoreCase(status)
                        ? PaymentResultStatus.FAILED
                        : PaymentResultStatus.PENDING;
        return new PaymentDto(paymentId, null, PaymentMethod.INSTALLMENT, null, resultStatus,
                params.get("transactionRef"), null);
    }

    @Override
    public PaymentDto processWebhook(Long paymentId, Map<String, String> params) {
        String status = params.getOrDefault("status", "");
        PaymentResultStatus resultStatus = switch (status.toUpperCase()) {
            case "APPROVED" -> PaymentResultStatus.COMPLETED;
            case "REJECTED" -> PaymentResultStatus.FAILED;
            default -> PaymentResultStatus.PENDING;
        };
        String transactionRef = params.get("transactionRef");
        log.info("Installment webhook received: paymentId={} status={} ref={}", paymentId, status, transactionRef);
        return new PaymentDto(paymentId, null, PaymentMethod.INSTALLMENT, null, resultStatus, transactionRef, null);
    }

    @Override
    public boolean verifyCallback(Map<String, String> params) {
        String signature = params.get("signature");
        String ref = params.get("ref");
        String status = params.get("status");
        if (signature == null || ref == null || status == null) return false;
        String data = "ref=" + ref + "&status=" + status;
        String computed = hmacSHA256(props.webhookSecret(), data);
        return signature.equalsIgnoreCase(computed);
    }

    @Override
    public PaymentDto queryStatus(Long paymentId, String transactionRef) {
        return new PaymentDto(paymentId, null, PaymentMethod.INSTALLMENT, null,
                PaymentResultStatus.PENDING, transactionRef, null);
    }

    private InstallmentProperties.ProviderConfig providerConfig(InstallmentProvider provider) {
        InstallmentProperties.ProviderConfig config = props.providers().get(provider);
        if (config == null) {
            throw new IllegalArgumentException("No config for installment provider: " + provider);
        }
        return config;
    }

    private static String hmacSHA256(String key, String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] result = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : result) sb.append(String.format("%02x", b & 0xff));
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
