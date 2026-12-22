package com.dawn.payment.controller;

import com.dawn.payment.dto.InstallmentPlanDto;
import com.dawn.payment.port.in.QueryInstallmentPlansUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping({"/api/v1/installment", "/installment"})
@RequiredArgsConstructor
public class InstallmentPlanController {

    private final QueryInstallmentPlansUseCase queryInstallmentPlansUseCase;

    @GetMapping("/plans")
    public List<InstallmentPlanDto> getPlans() {
        return queryInstallmentPlansUseCase.getPlans();
    }
}
