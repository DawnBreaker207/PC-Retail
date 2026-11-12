package com.dawn.payment.dto;

import com.dawn.payment.entity.enums.InstallmentProvider;

import java.math.BigDecimal;
import java.util.List;

public record InstallmentPlanDto(
        InstallmentProvider provider,
        String displayName,
        List<Integer> terms,
        BigDecimal minAmount
) {}
