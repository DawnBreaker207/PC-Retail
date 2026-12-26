package com.dawn.wishlist.controller;

import com.dawn.common.response.ResponseObject;
import com.dawn.common.security.AuthorizationConstants;
import com.dawn.common.utils.SecurityUtils;
import com.dawn.wishlist.dto.WishlistItemDto;
import com.dawn.wishlist.service.WishlistCommandService;
import com.dawn.wishlist.service.WishlistQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/wishlist")
@RequiredArgsConstructor
@PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
public class WishlistController {

    private final WishlistCommandService wishlistCommandService;
    private final WishlistQueryService wishlistQueryService;

    @GetMapping
    public ResponseObject<List<WishlistItemDto>> getWishlist() {
        Long userId = SecurityUtils.getCurrentUserId();
        return ResponseObject.success(wishlistQueryService.listByUser(userId));
    }

    @PostMapping("/{skuId}")
    public ResponseObject<WishlistItemDto> addItem(@PathVariable Long skuId) {
        Long userId = SecurityUtils.getCurrentUserId();
        return ResponseObject.created(wishlistCommandService.addItem(userId, skuId));
    }

    @PostMapping
    public ResponseObject<WishlistItemDto> addItemFromBody(@RequestBody Map<String, Object> body) {
        Long userId = SecurityUtils.getCurrentUserId();
        Long skuId = Long.valueOf(body.get("skuId").toString());
        return ResponseObject.created(wishlistCommandService.addItem(userId, skuId));
    }

    @DeleteMapping("/{skuId}")
    public ResponseObject<Void> removeItem(@PathVariable Long skuId) {
        Long userId = SecurityUtils.getCurrentUserId();
        wishlistCommandService.removeItem(userId, skuId);
        return ResponseObject.deleted();
    }

    @GetMapping("/{skuId}/check")
    public ResponseObject<Boolean> checkWishlisted(@PathVariable Long skuId) {
        Long userId = SecurityUtils.getCurrentUserId();
        return ResponseObject.success(wishlistQueryService.existsInWishlist(userId, skuId));
    }
}
