package com.dawn.engagement.infra.persistence;

import com.dawn.engagement.entity.Notification;
import com.dawn.engagement.port.out.NotificationPort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface JpaNotificationRepository extends JpaRepository<Notification, Long>, NotificationPort {
    @Override
    List<Notification> findByUserIdOrderByIdDesc(Long userId);
}
