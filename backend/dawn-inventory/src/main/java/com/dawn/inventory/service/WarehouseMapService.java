package com.dawn.inventory.service;

import com.dawn.common.exception.wrapper.ConflictException;
import com.dawn.common.exception.wrapper.ResourceNotFoundException;
import com.dawn.inventory.dto.WarehouseMapDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.*;

@Service
@RequiredArgsConstructor
public class WarehouseMapService {

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public List<ZoneDto> getMap() {
        List<Map<String, Object>> zoneRows = jdbcTemplate.queryForList(
                "SELECT zone_code, zone_name, category, description FROM warehouse_map_zone ORDER BY sort_order, zone_code");
        List<Map<String, Object>> shelfRows = jdbcTemplate.queryForList(
                "SELECT zone_code, shelf_code, shelf_name FROM warehouse_map_shelf ORDER BY sort_order, shelf_code");
        List<Map<String, Object>> binRows = jdbcTemplate.queryForList(
                "SELECT id, zone_code, shelf_code, bin_code, full_code, max_capacity, is_active, box_count FROM warehouse_map_bin ORDER BY sort_order, bin_code");
        List<Map<String, Object>> itemRows = jdbcTemplate.queryForList(
                "SELECT bin_id, sku_id, name, sku_code, quantity, tracking_type, serials_json::text AS serials_text FROM warehouse_map_bin_item ORDER BY id");

        Map<String, List<BinItemDto>> itemsByBin = new HashMap<>();
        for (Map<String, Object> row : itemRows) {
            String binId = (String) row.get("bin_id");
            List<String> serials = parseSerials((String) row.get("serials_text"));
            BinItemDto item = new BinItemDto(
                    ((Number) row.get("sku_id")).longValue(),
                    (String) row.get("name"),
                    (String) row.get("sku_code"),
                    ((Number) row.get("quantity")).intValue(),
                    (String) row.get("tracking_type"),
                    serials
            );
            itemsByBin.computeIfAbsent(binId, k -> new ArrayList<>()).add(item);
        }

        Map<String, List<BinDto>> binsByZoneShelf = new HashMap<>();
        for (Map<String, Object> row : binRows) {
            String binId = (String) row.get("id");
            String zoneCode = (String) row.get("zone_code");
            String shelfCode = (String) row.get("shelf_code");
            List<BinItemDto> products = itemsByBin.getOrDefault(binId, List.of());
            int productCount = products.stream().mapToInt(BinItemDto::quantity).sum();
            BinDto bin = new BinDto(
                    binId,
                    zoneCode,
                    shelfCode,
                    (String) row.get("bin_code"),
                    (String) row.get("full_code"),
                    productCount,
                    ((Number) row.get("max_capacity")).intValue(),
                    (Boolean) row.get("is_active"),
                    ((Number) row.get("box_count")).intValue(),
                    products
            );
            binsByZoneShelf.computeIfAbsent(zoneCode + "::" + shelfCode, k -> new ArrayList<>()).add(bin);
        }

        Map<String, List<ShelfDto>> shelvesByZone = new HashMap<>();
        for (Map<String, Object> row : shelfRows) {
            String zoneCode = (String) row.get("zone_code");
            String shelfCode = (String) row.get("shelf_code");
            List<BinDto> bins = binsByZoneShelf.getOrDefault(zoneCode + "::" + shelfCode, List.of());
            shelvesByZone.computeIfAbsent(zoneCode, k -> new ArrayList<>())
                    .add(new ShelfDto(shelfCode, (String) row.get("shelf_name"), bins));
        }

        List<ZoneDto> result = new ArrayList<>();
        for (Map<String, Object> row : zoneRows) {
            String zoneCode = (String) row.get("zone_code");
            result.add(new ZoneDto(
                    zoneCode,
                    (String) row.get("zone_name"),
                    (String) row.get("category"),
                    (String) row.get("description"),
                    shelvesByZone.getOrDefault(zoneCode, List.of())
            ));
        }
        return result;
    }

    @Transactional
    public ZoneDto addZone(String zoneCode, String zoneName, String category, String description) {
        String code = zoneCode.trim().toUpperCase();
        Integer exists = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warehouse_map_zone WHERE zone_code = ?", Integer.class, code);
        if (exists != null && exists > 0) {
            throw new ConflictException("Phân khu " + code + " đã tồn tại");
        }
        Integer maxSort = jdbcTemplate.queryForObject("SELECT COALESCE(MAX(sort_order), 0) FROM warehouse_map_zone", Integer.class);
        int sort = (maxSort == null ? 0 : maxSort) + 1;
        String finalName = (zoneName != null && !zoneName.isBlank()) ? zoneName.trim() : ("Khu " + code + " — " + category.trim());
        String finalDesc = (description != null && !description.isBlank()) ? description.trim() : ("Khu vực lưu trữ " + category.trim());

        jdbcTemplate.update(
                "INSERT INTO warehouse_map_zone (zone_code, zone_name, category, description, sort_order) VALUES (?, ?, ?, ?, ?)",
                code, finalName, category.trim(), finalDesc, sort);
        jdbcTemplate.update(
                "INSERT INTO warehouse_map_shelf (zone_code, shelf_code, shelf_name, sort_order) VALUES (?, '01', 'Kệ 01 (Mặc định)', 1)",
                code);
        insertEmptyBin(code, "01", "01A", 1);
        insertEmptyBin(code, "01", "01B", 2);

        return getMap().stream().filter(z -> z.zoneCode().equals(code)).findFirst().orElseThrow();
    }

    @Transactional
    public void deleteZone(String zoneCode) {
        String code = zoneCode.trim().toUpperCase();
        Integer stockSum = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(i.quantity), 0) FROM warehouse_map_bin_item i JOIN warehouse_map_bin b ON b.id = i.bin_id WHERE b.zone_code = ?",
                Integer.class, code);
        if (stockSum != null && stockSum > 0) {
            throw new ConflictException("Không thể xóa phân khu " + code + " vì vẫn còn hàng hóa bên trong");
        }
        int deleted = jdbcTemplate.update("DELETE FROM warehouse_map_zone WHERE zone_code = ?", code);
        if (deleted == 0) {
            throw new ResourceNotFoundException("Không tìm thấy phân khu: " + code);
        }
    }

    @Transactional
    public ShelfDto addShelf(String zoneCode) {
        String code = zoneCode.trim().toUpperCase();
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warehouse_map_shelf WHERE zone_code = ?", Integer.class, code);
        int nextNum = (count == null ? 0 : count) + 1;
        String shelfCode = String.format("%02d", nextNum);
        jdbcTemplate.update(
                "INSERT INTO warehouse_map_shelf (zone_code, shelf_code, shelf_name, sort_order) VALUES (?, ?, ?, ?)",
                code, shelfCode, "Kệ " + shelfCode + " (Mới)", nextNum);
        insertEmptyBin(code, shelfCode, shelfCode + "A", 1);
        insertEmptyBin(code, shelfCode, shelfCode + "B", 2);
        return getMap().stream()
                .filter(z -> z.zoneCode().equals(code))
                .flatMap(z -> z.shelves().stream())
                .filter(s -> s.shelfCode().equals(shelfCode))
                .findFirst()
                .orElseThrow();
    }

    @Transactional
    public BinDto addBin(String zoneCode, String shelfCode) {
        String zCode = zoneCode.trim().toUpperCase();
        String sCode = shelfCode.trim();
        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warehouse_map_bin WHERE zone_code = ? AND shelf_code = ?",
                Integer.class, zCode, sCode);
        int nextIdx = (count == null ? 0 : count);
        char letter = (char) ('A' + (nextIdx % 26));
        String binCode = sCode + letter;
        String fullCode = zCode + "-" + sCode + "-" + binCode;
        Integer exists = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM warehouse_map_bin WHERE id = ?", Integer.class, fullCode);
        if (exists != null && exists > 0) {
            binCode = sCode + letter + (nextIdx + 1);
            fullCode = zCode + "-" + sCode + "-" + binCode;
        }
        insertEmptyBin(zCode, sCode, binCode, nextIdx + 1);
        return getBinById(fullCode);
    }

    @Transactional
    public BinDto updateBin(String binId, Integer maxCapacity, Boolean isActive) {
        BinDto current = getBinById(binId);
        if (maxCapacity != null) {
            if (maxCapacity < current.productCount()) {
                throw new ConflictException("Sức chứa mới (" + maxCapacity + ") nhỏ hơn số lượng đang có (" + current.productCount() + ")");
            }
            jdbcTemplate.update("UPDATE warehouse_map_bin SET max_capacity = ? WHERE id = ?", maxCapacity, binId);
        }
        if (isActive != null) {
            if (!isActive && current.productCount() > 0) {
                throw new ConflictException("Không thể ngưng hoạt động ô đang chứa hàng hóa");
            }
            jdbcTemplate.update("UPDATE warehouse_map_bin SET is_active = ? WHERE id = ?", isActive, binId);
        }
        return getBinById(binId);
    }

    @Transactional
    public void deleteBin(String binId) {
        BinDto current = getBinById(binId);
        if (current.isActive() || current.productCount() > 0) {
            throw new ConflictException("Chỉ có thể xóa vĩnh viễn ô đã ngưng hoạt động và không còn hàng");
        }
        jdbcTemplate.update("DELETE FROM warehouse_map_bin WHERE id = ?", binId);
    }

    @Transactional
    public void relocate(String sourceBinId, String targetBinId, int quantity) {
        if (sourceBinId.equals(targetBinId)) {
            throw new ConflictException("Ô nguồn và ô đích không được trùng nhau");
        }
        if (quantity <= 0) {
            throw new ConflictException("Số lượng điều chuyển phải lớn hơn 0");
        }

        BinDto src = getBinById(sourceBinId);
        BinDto dst = getBinById(targetBinId);

        if (!dst.isActive()) {
            throw new ConflictException("Ô đích " + dst.fullCode() + " đang ngưng hoạt động");
        }
        if (src.products().isEmpty()) {
            throw new ConflictException("Ô nguồn " + src.fullCode() + " không có hàng hóa");
        }

        BinItemDto item = src.products().getFirst();
        if (quantity > item.quantity()) {
            throw new ConflictException("Số lượng điều chuyển vượt quá số lượng hiện có (" + item.quantity() + ")");
        }
        if (dst.productCount() + quantity > dst.maxCapacity()) {
            throw new ConflictException("Ô đích " + dst.fullCode() + " chỉ còn sức chứa " + (dst.maxCapacity() - dst.productCount()));
        }

        // Update source item
        List<String> srcSerials = new ArrayList<>(item.serials());
        List<String> movedSerials = new ArrayList<>();
        if ("SERIALIZED".equals(item.trackingType()) && !srcSerials.isEmpty()) {
            int take = Math.min(quantity, srcSerials.size());
            movedSerials.addAll(srcSerials.subList(0, take));
            srcSerials = new ArrayList<>(srcSerials.subList(take, srcSerials.size()));
        }

        int remaining = item.quantity() - quantity;
        if (remaining <= 0) {
            jdbcTemplate.update("DELETE FROM warehouse_map_bin_item WHERE bin_id = ? AND sku_id = ?", sourceBinId, item.skuId());
        } else {
            jdbcTemplate.update(
                    "UPDATE warehouse_map_bin_item SET quantity = ?, serials_json = ?::jsonb WHERE bin_id = ? AND sku_id = ?",
                    remaining, toJson(srcSerials), sourceBinId, item.skuId());
        }

        // Upsert target item
        Optional<BinItemDto> existingDst = dst.products().stream().filter(p -> p.skuId().equals(item.skuId())).findFirst();
        if (existingDst.isPresent()) {
            BinItemDto dstItem = existingDst.get();
            List<String> mergedSerials = new ArrayList<>(dstItem.serials());
            mergedSerials.addAll(movedSerials);
            jdbcTemplate.update(
                    "UPDATE warehouse_map_bin_item SET quantity = ?, serials_json = ?::jsonb WHERE bin_id = ? AND sku_id = ?",
                    dstItem.quantity() + quantity, toJson(mergedSerials), targetBinId, item.skuId());
        } else {
            jdbcTemplate.update(
                    "INSERT INTO warehouse_map_bin_item (bin_id, sku_id, name, sku_code, quantity, tracking_type, serials_json) VALUES (?, ?, ?, ?, ?, ?, ?::jsonb)",
                    targetBinId, item.skuId(), item.name(), item.skuCode(), quantity, item.trackingType(), toJson(movedSerials));
        }
    }

    private void insertEmptyBin(String zoneCode, String shelfCode, String binCode, int sortOrder) {
        String fullCode = zoneCode + "-" + shelfCode + "-" + binCode;
        jdbcTemplate.update(
                "INSERT INTO warehouse_map_bin (id, zone_code, shelf_code, bin_code, full_code, max_capacity, is_active, box_count, sort_order) VALUES (?, ?, ?, ?, ?, 20, TRUE, 0, ?)",
                fullCode, zoneCode, shelfCode, binCode, fullCode, sortOrder);
    }

    private BinDto getBinById(String binId) {
        return getMap().stream()
                .flatMap(z -> z.shelves().stream())
                .flatMap(s -> s.bins().stream())
                .filter(b -> b.id().equals(binId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ô lưu trữ: " + binId));
    }

    private List<String> parseSerials(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String toJson(List<String> serials) {
        try {
            return objectMapper.writeValueAsString(serials);
        } catch (Exception e) {
            return "[]";
        }
    }
}
