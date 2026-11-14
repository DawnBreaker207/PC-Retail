package com.dawn.common.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.util.Collections;
import java.util.List;

/**
 * Generic domain-agnostic response envelope for keyset/cursor-based streaming queries.
 * Adheres to REST best practices (hasMore, nextCursor, data).
 *
 * @param <T> Item payload type
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CursorResult<T> implements Serializable {

    @Builder.Default
    private List<T> data = Collections.emptyList();

    private String nextCursor;

    private boolean hasMore;

    public static <T> CursorResult<T> of(List<T> data, String nextCursor, boolean hasMore) {
        return CursorResult.<T>builder()
                .data(data != null ? data : Collections.emptyList())
                .nextCursor(nextCursor)
                .hasMore(hasMore)
                .build();
    }

    public static <T> CursorResult<T> empty() {
        return CursorResult.<T>builder()
                .data(Collections.emptyList())
                .nextCursor(null)
                .hasMore(false)
                .build();
    }
}
