package com.dawn.promotion.service;

import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.promotion.dto.VoucherValidationResult;
import com.dawn.promotion.entity.Voucher;
import com.dawn.promotion.entity.enums.DiscountType;
import com.dawn.promotion.port.out.PromotionCachePort;
import com.dawn.promotion.port.out.VoucherRepository;
import com.dawn.promotion.port.out.VoucherUsageRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class PromotionCheckoutCommandServiceTest {

    private VoucherRepository voucherRepo;
    private VoucherUsageRepository voucherUsageRepo;
    private PromotionCachePort cachePort;
    private PromotionCheckoutCommandService service;

    @BeforeEach
    void setUp() {
        voucherRepo = mock(VoucherRepository.class);
        voucherUsageRepo = mock(VoucherUsageRepository.class);
        cachePort = mock(PromotionCachePort.class);
        service = new PromotionCheckoutCommandService(voucherRepo, voucherUsageRepo, cachePort);
    }

    @Test
    void recordUsageRejectsExhaustedVoucherUnderDbLock() {
        Voucher voucher = Voucher.builder()
                .code("SAVE10")
                .discountType(DiscountType.FIXED)
                .discountValue(BigDecimal.valueOf(10_000))
                .remainingQuantity(0)
                .build();
        when(voucherRepo.findWithLockByCodeInAndDeletedAtIsNull(List.of("SAVE10")))
                .thenReturn(List.of(voucher));

        assertThatThrownBy(() -> service.recordUsage(1L, 100L, List.of("SAVE10"), BigDecimal.valueOf(500_000)))
                .isInstanceOf(InvalidRequestException.class)
                .hasMessageContaining("SAVE10");
        verify(voucherUsageRepo, never()).save(any());
        verify(voucherRepo, never()).save(any());
    }

    @Test
    void validateFallsBackToDbRemainingWhenCacheMisses() {
        Voucher voucher = Voucher.builder()
                .code("SAVE10")
                .discountType(DiscountType.FIXED)
                .discountValue(BigDecimal.valueOf(10_000))
                .remainingQuantity(0)
                .build();
        when(voucherRepo.findByCodeAndDeletedAtIsNull("SAVE10")).thenReturn(Optional.of(voucher));
        when(cachePort.getVoucherRemaining("SAVE10")).thenReturn(null);

        VoucherValidationResult result = service.validate("SAVE10", BigDecimal.valueOf(500_000));

        assertThat(result.valid()).isFalse();
        assertThat(result.errorMessage()).contains("exhausted");
    }
}
