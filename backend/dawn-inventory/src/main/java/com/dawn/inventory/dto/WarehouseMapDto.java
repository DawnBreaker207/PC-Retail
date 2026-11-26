package com.dawn.inventory.dto;

import java.util.List;

public class WarehouseMapDto {

    public record BinItemDto(
            Long skuId,
            String name,
            String skuCode,
            int quantity,
            String trackingType,
            List<String> serials
    ) {}

    public record BinDto(
            String id,
            String zoneCode,
            String shelfCode,
            String binCode,
            String fullCode,
            int productCount,
            int maxCapacity,
            boolean isActive,
            int boxCount,
            List<BinItemDto> products
    ) {}

    public record ShelfDto(
            String shelfCode,
            String shelfName,
            List<BinDto> bins
    ) {}

    public record ZoneDto(
            String zoneCode,
            String zoneName,
            String category,
            String description,
            List<ShelfDto> shelves
    ) {}
}
