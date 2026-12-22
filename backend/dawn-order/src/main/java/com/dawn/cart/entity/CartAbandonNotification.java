package com.dawn.cart.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "cart_abandon_notifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CartAbandonNotification {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "notified_at", nullable = false)
    @Builder.Default
    private Instant notifiedAt = Instant.now();
}
