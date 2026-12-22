package com.dawn.order.port.out;

import com.dawn.order.entity.ShippingZone;
import java.util.List;
import java.util.Optional;

public interface ShippingZonePort {
    List<ShippingZone> findByActiveTrue();
    Optional<ShippingZone> findByZoneCode(String zoneCode);
}
