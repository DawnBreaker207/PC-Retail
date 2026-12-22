package com.dawn.engagement.infra.persistence;

import com.dawn.engagement.entity.WishlistItem;
import com.dawn.engagement.port.out.WishlistPort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface JpaWishlistRepository extends JpaRepository<WishlistItem, Long>, WishlistPort {
    @Override
    List<WishlistItem> findByUserId(Long userId);

    @Override
    Optional<WishlistItem> findByUserIdAndSkuId(Long userId, Long skuId);
}
