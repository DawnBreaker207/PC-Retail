package com.dawn.order.port.out;

public interface NotificationEventPort {
    void send(String topic, String key, String payload);
}
