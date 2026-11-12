package com.dawn.payment.infra.installment;

import com.dawn.payment.entity.enums.InstallmentProvider;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@ConfigurationProperties(prefix = "payment.installment")
public record InstallmentProperties(
        String webhookSecret,
        Map<InstallmentProvider, ProviderConfig> providers
) {
    public record ProviderConfig(
            String displayName,
            String portalUrl,
            List<Integer> terms,
            BigDecimal minAmount
    ) {}
}
