package com.dawn.payment.infra.installment;

import com.dawn.payment.dto.InstallmentPlanDto;
import com.dawn.payment.port.in.QueryInstallmentPlansUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class InstallmentPlanQueryAdapter implements QueryInstallmentPlansUseCase {

    private final InstallmentProperties props;

    @Override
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
