package com.dawn.common.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class CursorPage<T> {
    private List<T> items;
    private Long nextCursor;
    private Boolean hasNext;
    private Long totalElements;

    public static <T> CursorPage<T> of(List<T> items, Long nextCursor, boolean hasNext, Long totalElements) {
        return new CursorPage<>(items, nextCursor, hasNext, totalElements);
    }
}
