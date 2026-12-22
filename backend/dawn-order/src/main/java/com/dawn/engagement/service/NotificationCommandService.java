package com.dawn.engagement.service;

import com.dawn.common.exception.wrapper.ResourceNotFoundException;
import com.dawn.engagement.entity.Notification;
import com.dawn.engagement.port.out.NotificationPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationCommandService {

    private final NotificationPort notificationRepo;

    @Transactional
    public Notification markRead(Long id, Long userId) {
        Notification n = notificationRepo.findById(id)
                .filter(item -> item.getUserId() != null && item.getUserId().equals(userId))
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found: " + id));
        n.setRead(true);
        return notificationRepo.save(n);
    }

    @Transactional
    public void markAllRead(Long userId) {
        List<Notification> list = notificationRepo.findByUserIdOrderByIdDesc(userId);
        list.forEach(n -> n.setRead(true));
        notificationRepo.saveAll(list);
    }
}
