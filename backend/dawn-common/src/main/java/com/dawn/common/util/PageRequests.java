package com.dawn.common.util;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Bounded pagination helper enforcing {@code page >= 0} and {@code 1 <= size <= MAX_PAGE_SIZE (100)}
 * to prevent OOM and DB pool exhaustion from oversized {@code ?size=} requests.
 */
public final class PageRequests {

    public static final int MAX_PAGE_SIZE = 100;

    private PageRequests() {}

    public static int clampPage(int page) {
        return Math.max(0, page);
    }

    public static int clampSize(int size) {
        return Math.min(MAX_PAGE_SIZE, Math.max(1, size));
    }

    public static Pageable of(int page, int size) {
        return PageRequest.of(clampPage(page), clampSize(size));
    }

    public static Pageable of(int page, int size, Sort sort) {
        return PageRequest.of(clampPage(page), clampSize(size), sort);
    }
}
