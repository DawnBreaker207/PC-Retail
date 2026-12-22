package com.dawn.order.infra.persistence;

import com.dawn.order.entity.ShippingZone;
import com.dawn.order.port.out.ShippingZonePort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JpaShippingZoneRepository extends JpaRepository<ShippingZone, Long>, ShippingZonePort {
    @Override
    List<ShippingZone> findByActiveTrue();

    @Override
    Optional<ShippingZone> findByZoneCode(String zoneCode);
}
