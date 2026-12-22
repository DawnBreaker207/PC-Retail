package com.dawn.rating.infra.remote;

import com.dawn.rating.port.out.OrderVerifyPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class OrderVerifyRemoteAdapter implements OrderVerifyPort {

    private final OrderVerifyFeignClient feignClient;

    @Override
    public Map<String, Boolean> verifyPurchase(Long userId, Long skuId) {
        return feignClient.verifyPurchase(userId, skuId);
    }
}
