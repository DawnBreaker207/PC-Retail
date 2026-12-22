package com.dawn.rating.port.out;

import java.util.Map;

public interface OrderVerifyPort {
    Map<String, Boolean> verifyPurchase(Long userId, Long skuId);
}
