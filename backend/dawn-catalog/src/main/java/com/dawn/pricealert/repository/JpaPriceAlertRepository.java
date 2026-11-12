package com.dawn.pricealert.repository;

import com.dawn.pricealert.entity.PriceAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JpaPriceAlertRepository extends JpaRepository<PriceAlert, Long> {

    List<PriceAlert> findBySkuIdAndActiveTrue(Long skuId);

    Optional<PriceAlert> findByUserIdAndSkuId(Long userId, Long skuId);

    List<PriceAlert> findByUserIdAndActiveTrue(Long userId);
}
