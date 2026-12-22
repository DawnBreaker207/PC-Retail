package com.dawn.payment.port.in;

import com.dawn.payment.dto.InstallmentPlanDto;
import java.util.List;

public interface QueryInstallmentPlansUseCase {
    List<InstallmentPlanDto> getPlans();
}
