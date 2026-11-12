package com.dawn.store.service;

import com.dawn.store.controller.request.StoreRequest;
import com.dawn.store.dto.StoreDto;
import com.dawn.store.entity.Store;
import com.dawn.store.repository.JpaStoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class StoreService {

    private final JpaStoreRepository repo;

    public List<StoreDto> findAll() {
        return repo.findByActiveTrue().stream().map(this::toDto).toList();
    }

    public List<StoreDto> findByRegion(String region) {
        return repo.findByRegionCodeAndActiveTrue(region).stream().map(this::toDto).toList();
    }

    @Transactional
    public StoreDto create(StoreRequest req) {
        Store store = Store.builder()
                .code(req.code())
                .name(req.name())
                .address(req.address())
                .phone(req.phone())
                .regionCode(req.regionCode())
                .build();
        return toDto(repo.save(store));
    }

    @Transactional
    public StoreDto update(Long id, StoreRequest req) {
        Store store = repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
        store.setCode(req.code());
        store.setName(req.name());
        store.setAddress(req.address());
        store.setPhone(req.phone());
        store.setRegionCode(req.regionCode());
        return toDto(repo.save(store));
    }

    @Transactional
    public void deactivate(Long id) {
        Store store = repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Store not found"));
        store.setActive(false);
        repo.save(store);
    }

    private StoreDto toDto(Store s) {
        return new StoreDto(s.getId(), s.getCode(), s.getName(), s.getAddress(), s.getPhone(), s.getRegionCode(), s.getActive());
    }
}
