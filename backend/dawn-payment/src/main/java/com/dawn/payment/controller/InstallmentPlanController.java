package com.dawn.payment.controller;

import com.dawn.payment.dto.InstallmentPlanDto;
import com.dawn.payment.infra.installment.InstallmentProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping({"/api/v1/installment", "/installment"})
@RequiredArgsConstructor
public class InstallmentPlanController {

    private final InstallmentProperties props;

    @GetMapping("/plans")
    public List<InstallmentPlanDto> getPlans() {
        return props.providers().entrySet().stream()
                .map(e -> new InstallmentPlanDto(
                        e.getKey(),
                        e.getValue().displayName(),
                        e.getValue().terms(),
                        e.getValue().minAmount()))
                .toList();
    }
}
