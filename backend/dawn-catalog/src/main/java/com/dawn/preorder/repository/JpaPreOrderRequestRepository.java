package com.dawn.preorder.repository;

import com.dawn.preorder.entity.PreOrderRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JpaPreOrderRequestRepository extends JpaRepository<PreOrderRequest, Long> {

    List<PreOrderRequest> findBySkuIdAndStatus(Long skuId, String status);

    Optional<PreOrderRequest> findByUserIdAndSkuId(Long userId, Long skuId);

    List<PreOrderRequest> findByUserIdAndStatusNot(Long userId, String status);
}
