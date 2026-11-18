package com.dawn.common.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record OrderCreatedEvent(Long orderId, Long userId, String userEmail, List<InventoryLine> items, int version) {

    // backward-compat (Rule 11); deprecated — use full constructor to satisfy Rule 2 ECST
    @Deprecated
    public OrderCreatedEvent(Long orderId, Long userId) {
        this(orderId, userId, null, List.of(), 1);
    }

    @Deprecated
    public OrderCreatedEvent(Long orderId, Long userId, int version) {
        this(orderId, userId, null, List.of(), version);
    }

    @Deprecated
    public OrderCreatedEvent(Long orderId, Long userId, String userEmail) {
        this(orderId, userId, userEmail, List.of(), 1);
    }

    public OrderCreatedEvent(Long orderId, Long userId, String userEmail, List<InventoryLine> items) {
        this(orderId, userId, userEmail, items, 1);
    }
}
