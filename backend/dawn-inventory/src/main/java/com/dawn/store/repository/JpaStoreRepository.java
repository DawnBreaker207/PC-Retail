package com.dawn.store.repository;

import com.dawn.store.entity.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JpaStoreRepository extends JpaRepository<Store, Long> {
    List<Store> findByActiveTrue();
    List<Store> findByRegionCodeAndActiveTrue(String regionCode);
}
