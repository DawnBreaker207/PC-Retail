package com.dawn.store.controller;

import com.dawn.common.security.AuthorizationConstants;
import com.dawn.store.controller.request.StoreRequest;
import com.dawn.store.dto.StoreDto;
import com.dawn.store.service.StoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping({"/api/v1", ""})
@RequiredArgsConstructor
public class StoreController {

    private final StoreService storeService;

    @GetMapping("/stores")
    public List<StoreDto> list(@RequestParam(required = false) String region) {
        if (region != null && !region.isBlank()) {
            return storeService.findByRegion(region);
        }
        return storeService.findAll();
    }

    @PostMapping("/admin/stores")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public StoreDto create(@RequestBody StoreRequest req) {
        return storeService.create(req);
    }

    @PutMapping("/admin/stores/{id}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public StoreDto update(@PathVariable Long id, @RequestBody StoreRequest req) {
        return storeService.update(id, req);
    }

    @DeleteMapping("/admin/stores/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public void deactivate(@PathVariable Long id) {
        storeService.deactivate(id);
    }
}
