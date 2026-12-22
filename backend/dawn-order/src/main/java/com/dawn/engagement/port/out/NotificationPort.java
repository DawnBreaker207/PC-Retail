package com.dawn.engagement.port.out;

import com.dawn.engagement.entity.Notification;
import java.util.List;
import java.util.Optional;

public interface NotificationPort {
    Optional<Notification> findById(Long id);
    List<Notification> findByUserIdOrderByIdDesc(Long userId);
    Notification save(Notification notification);
    <S extends Notification> List<S> saveAll(Iterable<S> notifications);
}
