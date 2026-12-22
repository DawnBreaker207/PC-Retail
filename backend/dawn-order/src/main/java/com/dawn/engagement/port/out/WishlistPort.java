package com.dawn.engagement.port.out;

import com.dawn.engagement.entity.WishlistItem;
import java.util.List;
import java.util.Optional;

public interface WishlistPort {
    List<WishlistItem> findByUserId(Long userId);
    Optional<WishlistItem> findByUserIdAndSkuId(Long userId, Long skuId);
    WishlistItem save(WishlistItem item);
    void delete(WishlistItem item);
}
