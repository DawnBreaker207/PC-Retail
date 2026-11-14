package com.dawn.ai.controller;

import com.dawn.ai.dto.AiSearchResult;
import com.dawn.ai.optimizer.BuildOptimizerService;
import com.dawn.ai.port.in.SearchProductUseCase;
import com.dawn.ai.service.TrendingService;
import com.dawn.common.exception.ApiException;
import com.dawn.common.response.ResponseObject;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AIControllerTest {

    @Mock
    private SearchProductUseCase searchProductUseCase;
    @Mock
    private TrendingService trendingService;
    @Mock
    private BuildOptimizerService buildOptimizerService;

    private AIController controller;

    @BeforeEach
    void setUp() {
        controller = new AIController(searchProductUseCase, trendingService, buildOptimizerService);
    }

    @Test
    void search_throwsApiException_whenQueryIsNull() {
        ApiException ex = assertThrows(ApiException.class, () -> controller.search(null, 10));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertTrue(ex.getMessage().contains("must not be empty"));
    }

    @Test
    void search_throwsApiException_whenQueryIsWhitespace() {
        ApiException ex = assertThrows(ApiException.class, () -> controller.search("   ", 10));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertTrue(ex.getMessage().contains("must not be empty"));
    }

    @Test
    void search_throwsApiException_whenQueryExceeds256Chars() {
        String longQuery = "a".repeat(257);
        ApiException ex = assertThrows(ApiException.class, () -> controller.search(longQuery, 10));
        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        assertTrue(ex.getMessage().contains("exceeds maximum length"));
    }

    @Test
    void search_succeeds_whenQueryIsValid() {
        when(searchProductUseCase.search("gaming rtx 4090", 10)).thenReturn(Collections.emptyList());

        ResponseObject<List<AiSearchResult>> result = controller.search("gaming rtx 4090", 10);
        assertNotNull(result);
        verify(searchProductUseCase, times(1)).search("gaming rtx 4090", 10);
    }
}
