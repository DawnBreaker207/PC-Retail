package com.dawn.common.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.lang.reflect.Method;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

/**
 * Cross-field validator attaching the violation directly to {@code endField}.
 */
public class TimeWindowValidator implements ConstraintValidator<ValidTimeWindow, Object> {

    private String startField;
    private String endField;
    private String message;

    @Override
    public void initialize(ValidTimeWindow annotation) {
        this.startField = annotation.startField();
        this.endField = annotation.endField();
        this.message = annotation.message();
    }

    @Override
    public boolean isValid(Object value, ConstraintValidatorContext context) {
        if (value == null) {
            return true;
        }
        Instant start = extractInstant(value, startField);
        Instant end = extractInstant(value, endField);
        if (start == null || end == null) {
            return true;
        }
        if (end.isAfter(start)) {
            return true;
        }
        context.disableDefaultConstraintViolation();
        context.buildConstraintViolationWithTemplate(message)
                .addPropertyNode(endField)
                .addConstraintViolation();
        return false;
    }

    private static Instant extractInstant(Object target, String propertyName) {
        try {
            Method accessor = target.getClass().getMethod(propertyName);
            accessor.trySetAccessible();
            Object raw = accessor.invoke(target);
            return toInstant(raw);
        } catch (ReflectiveOperationException ignored) {
            return null;
        }
    }

    private static Instant toInstant(Object raw) {
        if (raw instanceof Instant instant) {
            return instant;
        }
        if (raw instanceof OffsetDateTime odt) {
            return odt.toInstant();
        }
        if (raw instanceof LocalDateTime ldt) {
            return ldt.toInstant(ZoneOffset.UTC);
        }
        return null;
    }
}
