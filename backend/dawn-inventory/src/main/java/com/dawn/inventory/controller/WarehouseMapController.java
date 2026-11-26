package com.dawn.inventory.controller;

import com.dawn.common.response.ResponseObject;
import com.dawn.common.security.AuthorizationConstants;
import com.dawn.inventory.dto.WarehouseMapDto.*;
import com.dawn.inventory.service.WarehouseMapService;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/inventory/warehouse-map")
@RequiredArgsConstructor
public class WarehouseMapController {

    private final WarehouseMapService warehouseMapService;

    public record AddZoneRequest(@NotBlank String zoneCode, String zoneName, @NotBlank String category, String description) {}
    public record UpdateBinRequest(@Min(1) Integer maxCapacity, Boolean isActive) {}
    public record RelocateRequest(@NotBlank String sourceBinId, @NotBlank String targetBinId, @Min(1) int quantity) {}

    @GetMapping
    @PreAuthorize(AuthorizationConstants.STAFF_OR_ADMIN)
    public ResponseObject<List<ZoneDto>> getMap() {
        return ResponseObject.success(warehouseMapService.getMap());
    }

    @PostMapping("/zones")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<ZoneDto> addZone(@RequestBody AddZoneRequest req) {
        return ResponseObject.success(warehouseMapService.addZone(req.zoneCode(), req.zoneName(), req.category(), req.description()), "Zone created");
    }

    @DeleteMapping("/zones/{zoneCode}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<Void> deleteZone(@PathVariable String zoneCode) {
        warehouseMapService.deleteZone(zoneCode);
        return ResponseObject.success(null, "Zone deleted");
    }

    @PostMapping("/zones/{zoneCode}/shelves")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<ShelfDto> addShelf(@PathVariable String zoneCode) {
        return ResponseObject.success(warehouseMapService.addShelf(zoneCode), "Shelf created");
    }

    @PostMapping("/zones/{zoneCode}/shelves/{shelfCode}/bins")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<BinDto> addBin(@PathVariable String zoneCode, @PathVariable String shelfCode) {
        return ResponseObject.success(warehouseMapService.addBin(zoneCode, shelfCode), "Bin created");
    }

    @PatchMapping("/bins/{binId}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<BinDto> updateBin(@PathVariable String binId, @RequestBody UpdateBinRequest req) {
        return ResponseObject.success(warehouseMapService.updateBin(binId, req.maxCapacity(), req.isActive()), "Bin updated");
    }

    @DeleteMapping("/bins/{binId}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<Void> deleteBin(@PathVariable String binId) {
        warehouseMapService.deleteBin(binId);
        return ResponseObject.success(null, "Bin deleted");
    }

    @PostMapping("/relocate")
    @PreAuthorize(AuthorizationConstants.STAFF_OR_ADMIN)
    public ResponseObject<Void> relocate(@RequestBody RelocateRequest req) {
        warehouseMapService.relocate(req.sourceBinId(), req.targetBinId(), req.quantity());
        return ResponseObject.success(null, "Relocated successfully");
    }
}
