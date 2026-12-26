package com.dawn.common.util;

import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;

import static org.assertj.core.api.Assertions.assertThat;

class PageRequestsTest {

    @Test
    void clampsNegativePageAndOversizedPageSize() {
        Pageable p = PageRequests.of(-5, 999_999);
        assertThat(p.getPageNumber()).isEqualTo(0);
        assertThat(p.getPageSize()).isEqualTo(PageRequests.MAX_PAGE_SIZE);
    }

    @Test
    void clampsZeroOrNegativeSizeToOne() {
        assertThat(PageRequests.clampSize(0)).isEqualTo(1);
        assertThat(PageRequests.clampSize(-10)).isEqualTo(1);
        assertThat(PageRequests.clampSize(25)).isEqualTo(25);
    }
}
