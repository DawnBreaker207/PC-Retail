package com.dawn.common.persistence;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;

/**
 * Keyset pagination slice built from {@code LIMIT (limit + 1)} queries without running {@code COUNT(*)}.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record KeysetPage<T>(List<T> items, boolean hasMore) {

    public static <T> KeysetPage<T> of(List<T> fetchedPlusOne, int limit) {
        if (fetchedPlusOne == null || fetchedPlusOne.isEmpty()) {
            return new KeysetPage<>(List.of(), false);
        }
        int safeLimit = Math.max(1, limit);
        boolean more = fetchedPlusOne.size() > safeLimit;
        List<T> slice = more ? fetchedPlusOne.subList(0, safeLimit) : List.copyOf(fetchedPlusOne);
        return new KeysetPage<>(slice, more);
    }
}
