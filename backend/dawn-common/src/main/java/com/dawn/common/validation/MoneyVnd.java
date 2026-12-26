package com.dawn.common.validation;

/**
 * Self-validating VND currency Value Object (integer VND, never negative).
 */
public record MoneyVnd(long amount) {
    public MoneyVnd {
        if (amount < 0) {
            throw new IllegalArgumentException("So tien VND khong duoc am: " + amount);
        }
    }

    public boolean isPositive() {
        return amount > 0;
    }

    public MoneyVnd plus(MoneyVnd other) {
        return new MoneyVnd(Math.addExact(amount, other.amount));
    }
}
