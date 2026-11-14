package com.dawn.common.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record OrderCreatedEvent(Long orderId, Long userId, String userEmail, int version) {
    public OrderCreatedEvent(Long orderId, Long userId) {
        this(orderId, userId, null, 1);
    }

    public OrderCreatedEvent(Long orderId, Long userId, int version) {
        this(orderId, userId, null, version);
    }

    public OrderCreatedEvent(Long orderId, Long userId, String userEmail) {
        this(orderId, userId, userEmail, 1);
    }
}
