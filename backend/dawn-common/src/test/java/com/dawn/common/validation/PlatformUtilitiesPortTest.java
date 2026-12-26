package com.dawn.common.validation;

import com.dawn.common.exception.wrapper.ConflictException;
import com.dawn.common.idempotency.DistributedIdempotencyAspect;
import com.dawn.common.idempotency.DistributedIdempotent;
import com.dawn.common.security.FileSignatureValidator;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.reflect.MethodSignature;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class PlatformUtilitiesPortTest {

    @ValidTimeWindow(startField = "startTime", endField = "endTime")
    record CampaignWindow(Instant startTime, Instant endTime) {}

    static class DummyTarget {
        @DistributedIdempotent(key = "#p0", prefix = "test:", ttlSeconds = 60)
        public String handle(String idempotencyKey) {
            return "ok:" + idempotencyKey;
        }
    }

    @Test
    void fileSignatureValidatorBlocksExecutablesAndScriptsAndAllowsImages() {
        assertThat(FileSignatureValidator.isSafe(new byte[]{0x4D, 0x5A, 0x00, 0x00}, "image/png")).isFalse();
        assertThat(FileSignatureValidator.isSafe("<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8), "image/jpeg")).isFalse();
        assertThat(FileSignatureValidator.isSafe(new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47}, "image/png")).isTrue();
    }

    @Test
    void moneyVndRejectsNegativeAndAddsSafely() {
        assertThatThrownBy(() -> new MoneyVnd(-1)).isInstanceOf(IllegalArgumentException.class);
        assertThat(new MoneyVnd(10_000).plus(new MoneyVnd(5_000)).amount()).isEqualTo(15_000);
    }

    @Test
    void validTimeWindowEnforcesEndAfterStart() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        assertThat(validator.validate(new CampaignWindow(now, now.plusSeconds(60)))).isEmpty();
        assertThat(validator.validate(new CampaignWindow(now, now.minusSeconds(1)))).hasSize(1);
    }

    @Test
    void distributedIdempotencyAspectRejectsDuplicateAndReleasesOnFailure() throws Throwable {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> ops = mock();
        when(redis.opsForValue()).thenReturn(ops);

        DistributedIdempotencyAspect aspect = new DistributedIdempotencyAspect(redis);
        Method method = DummyTarget.class.getMethod("handle", String.class);
        DistributedIdempotent ann = method.getAnnotation(DistributedIdempotent.class);

        ProceedingJoinPoint pjp = mock(ProceedingJoinPoint.class);
        MethodSignature sig = mock(MethodSignature.class);
        when(pjp.getSignature()).thenReturn(sig);
        when(sig.getMethod()).thenReturn(method);
        when(pjp.getArgs()).thenReturn(new Object[]{"k-1"});

        when(ops.setIfAbsent(eq("test:k-1"), eq("IN_FLIGHT"), eq(Duration.ofSeconds(60)))).thenReturn(false);
        assertThatThrownBy(() -> aspect.enforceIdempotency(pjp, ann))
                .isInstanceOf(ConflictException.class);

        when(ops.setIfAbsent(eq("test:k-1"), eq("IN_FLIGHT"), eq(Duration.ofSeconds(60)))).thenReturn(true);
        when(pjp.proceed()).thenThrow(new IllegalStateException("boom"));
        assertThatThrownBy(() -> aspect.enforceIdempotency(pjp, ann))
                .isInstanceOf(IllegalStateException.class);
        verify(redis).delete("test:k-1");
    }
}
