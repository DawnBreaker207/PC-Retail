package com.dawn.common.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Cross-field Bean Validation constraint ensuring {@code endField > startField}.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = TimeWindowValidator.class)
public @interface ValidTimeWindow {
    String message() default "Thoi gian ket thuc phai sau thoi gian bat dau";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    String startField() default "startTime";

    String endField() default "endTime";
}
