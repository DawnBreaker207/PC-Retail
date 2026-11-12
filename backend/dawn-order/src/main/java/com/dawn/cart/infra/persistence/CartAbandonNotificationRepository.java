package com.dawn.cart.infra.persistence;

import com.dawn.cart.entity.CartAbandonNotification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface CartAbandonNotificationRepository extends JpaRepository<CartAbandonNotification, Long> {
}
