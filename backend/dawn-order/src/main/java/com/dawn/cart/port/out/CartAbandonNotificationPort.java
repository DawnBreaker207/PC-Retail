package com.dawn.cart.port.out;

import com.dawn.cart.entity.CartAbandonNotification;
import java.util.Optional;

public interface CartAbandonNotificationPort {
    Optional<CartAbandonNotification> findById(Long userId);
    CartAbandonNotification save(CartAbandonNotification notification);
}
