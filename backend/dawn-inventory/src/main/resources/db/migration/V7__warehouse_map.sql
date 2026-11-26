-- dawn-inventory: visual warehouse map schema & initial layout seed

CREATE TABLE IF NOT EXISTS warehouse_map_zone (
    zone_code   VARCHAR(16)  PRIMARY KEY,
    zone_name   VARCHAR(255) NOT NULL,
    category    VARCHAR(100) NOT NULL,
    description TEXT         NOT NULL DEFAULT '',
    sort_order  INT          NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS warehouse_map_shelf (
    id          BIGSERIAL    PRIMARY KEY,
    zone_code   VARCHAR(16)  NOT NULL REFERENCES warehouse_map_zone(zone_code) ON DELETE CASCADE,
    shelf_code  VARCHAR(16)  NOT NULL,
    shelf_name  VARCHAR(255) NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    UNIQUE (zone_code, shelf_code)
);

CREATE TABLE IF NOT EXISTS warehouse_map_bin (
    id           VARCHAR(64) PRIMARY KEY,
    zone_code    VARCHAR(16) NOT NULL,
    shelf_code   VARCHAR(16) NOT NULL,
    bin_code     VARCHAR(16) NOT NULL,
    full_code    VARCHAR(64) NOT NULL,
    max_capacity INT         NOT NULL DEFAULT 20,
    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    box_count    INT         NOT NULL DEFAULT 0,
    sort_order   INT         NOT NULL DEFAULT 0,
    FOREIGN KEY (zone_code, shelf_code) REFERENCES warehouse_map_shelf(zone_code, shelf_code) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS warehouse_map_bin_item (
    id            BIGSERIAL    PRIMARY KEY,
    bin_id        VARCHAR(64)  NOT NULL REFERENCES warehouse_map_bin(id) ON DELETE CASCADE,
    sku_id        BIGINT       NOT NULL,
    name          VARCHAR(255) NOT NULL,
    sku_code      VARCHAR(100) NOT NULL,
    quantity      INT          NOT NULL DEFAULT 0,
    tracking_type VARCHAR(20)  NOT NULL DEFAULT 'SERIALIZED',
    serials_json  JSONB        NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_wmap_bin_zone_shelf ON warehouse_map_bin (zone_code, shelf_code);
CREATE INDEX IF NOT EXISTS idx_wmap_item_bin ON warehouse_map_bin_item (bin_id);

-- Initial Seed (idempotent)
INSERT INTO warehouse_map_zone (zone_code, zone_name, category, description, sort_order) VALUES
('A', 'Khu A — Card màn hình (VGA / GPU)', 'VGA / GPU', 'Khu vực lưu trữ các dòng Card đồ họa cao cấp ASUS, MSI, Gigabyte', 1),
('B', 'Khu B — Vi xử lý & Bo mạch chủ (CPU / Mainboard)', 'CPU & Mainboard', 'Lưu trữ CPU Intel Core i5/i7/i9, AMD Ryzen và Mainboard Z790/B650', 2),
('C', 'Khu C — Bộ nhớ & Lưu trữ (RAM / SSD / Nguồn)', 'RAM / SSD / PSU', 'Các dòng RAM DDR5, SSD NVMe Gen4 và Nguồn 750W-1200W', 3),
('D', 'Khu D — Màn hình & Gaming Gear', 'Màn hình & Gear', 'Khu lưu trữ Màn hình OLED/IPS, Bàn phím cơ và Chuột Gaming', 4)
ON CONFLICT (zone_code) DO NOTHING;

INSERT INTO warehouse_map_shelf (zone_code, shelf_code, shelf_name, sort_order) VALUES
('A', '01', 'Kệ 01 (RTX 40 Series)', 1),
('A', '02', 'Kệ 02 (RTX 4060 / 4070)', 2),
('B', '01', 'Kệ 01 (CPU Intel / AMD)', 1),
('B', '02', 'Kệ 02 (Mainboard Gaming)', 2),
('C', '01', 'Kệ 01 (RAM & SSD NVMe)', 1),
('C', '02', 'Kệ 02 (Nguồn PSU)', 2),
('D', '01', 'Kệ 01 (Màn hình & Gear)', 1)
ON CONFLICT (zone_code, shelf_code) DO NOTHING;

INSERT INTO warehouse_map_bin (id, zone_code, shelf_code, bin_code, full_code, max_capacity, is_active, box_count, sort_order) VALUES
('A-01-01A', 'A', '01', '01A', 'A-01-01A', 15, TRUE, 2, 1),
('A-01-01B', 'A', '01', '01B', 'A-01-01B', 12, TRUE, 1, 2),
('A-01-01C', 'A', '01', '01C', 'A-01-01C', 15, TRUE, 0, 3),
('A-01-01D', 'A', '01', '01D', 'A-01-01D', 10, TRUE, 2, 4),
('A-02-02A', 'A', '02', '02A', 'A-02-02A', 20, TRUE, 1, 1),
('A-02-02B', 'A', '02', '02B', 'A-02-02B', 20, TRUE, 0, 2),
('A-02-02C', 'A', '02', '02C', 'A-02-02C', 15, FALSE, 0, 3),
('B-01-01A', 'B', '01', '01A', 'B-01-01A', 25, TRUE, 3, 1),
('B-01-01B', 'B', '01', '01B', 'B-01-01B', 25, TRUE, 1, 2),
('B-01-01C', 'B', '01', '01C', 'B-01-01C', 20, TRUE, 0, 3),
('B-02-02A', 'B', '02', '02A', 'B-02-02A', 15, TRUE, 1, 1),
('B-02-02B', 'B', '02', '02B', 'B-02-02B', 15, TRUE, 0, 2),
('C-01-01A', 'C', '01', '01A', 'C-01-01A', 40, TRUE, 4, 1),
('C-01-01B', 'C', '01', '01B', 'C-01-01B', 40, TRUE, 2, 2),
('C-01-01C', 'C', '01', '01C', 'C-01-01C', 30, TRUE, 0, 3),
('C-02-02A', 'C', '02', '02A', 'C-02-02A', 12, TRUE, 1, 1),
('C-02-02B', 'C', '02', '02B', 'C-02-02B', 12, TRUE, 0, 2),
('D-01-01A', 'D', '01', '01A', 'D-01-01A', 10, TRUE, 2, 1),
('D-01-01B', 'D', '01', '01B', 'D-01-01B', 25, TRUE, 1, 2),
('D-01-01C', 'D', '01', '01C', 'D-01-01C', 20, TRUE, 0, 3)
ON CONFLICT (id) DO NOTHING;

INSERT INTO warehouse_map_bin_item (bin_id, sku_id, name, sku_code, quantity, tracking_type, serials_json)
SELECT * FROM (VALUES
('A-01-01A', 101::bigint, 'ASUS ROG Strix GeForce RTX 4090 24GB GDDR6X', 'VGA-ROG-4090', 12, 'SERIALIZED', '["SN4090-ROG-0811","SN4090-ROG-0812","SN4090-ROG-0813","SN4090-ROG-0814","SN4090-ROG-0815"]'::jsonb),
('A-01-01B', 102::bigint, 'MSI GeForce RTX 4080 SUPER 16GB GAMING X SLIM', 'VGA-MSI-4080S', 8, 'SERIALIZED', '["SN4080S-MSI-0101","SN4080S-MSI-0102","SN4080S-MSI-0103"]'::jsonb),
('A-01-01D', 103::bigint, 'Gigabyte RTX 4070 Ti SUPER AERO OC 16G', 'VGA-GIG-4070TIS', 9, 'SERIALIZED', '["SN4070TS-GIG-031","SN4070TS-GIG-032"]'::jsonb),
('A-02-02A', 104::bigint, 'ASUS Dual GeForce RTX 4060 Ti OC 8GB', 'VGA-ASUS-4060TI', 11, 'SERIALIZED', '["SN4060TI-AS-501","SN4060TI-AS-502"]'::jsonb),
('B-01-01A', 201::bigint, 'Intel Core i9-14900K (24 Cores / 32 Threads)', 'CPU-INT-14900K', 23, 'SERIALIZED', '["SN14900K-001","SN14900K-002","SN14900K-003"]'::jsonb),
('B-01-01B', 202::bigint, 'AMD Ryzen 7 7800X3D (8 Cores / 16 Threads)', 'CPU-AMD-7800X3D', 10, 'SERIALIZED', '["SN7800X3D-011","SN7800X3D-012"]'::jsonb),
('B-02-02A', 203::bigint, 'ASUS ROG MAXIMUS Z790 HERO DDR5', 'MB-ROG-Z790', 6, 'SERIALIZED', '["SNZ790-HR-091","SNZ790-HR-092"]'::jsonb),
('C-01-01A', 301::bigint, 'Corsair Dominator Titanium 64GB (2x32GB) DDR5 6000MHz', 'RAM-COR-64G-D5', 36, 'BULK', '[]'::jsonb),
('C-01-01B', 302::bigint, 'Samsung 990 PRO 2TB PCIe 4.0 NVMe M.2 SSD', 'SSD-SAM-990PRO-2T', 18, 'SERIALIZED', '["SN990P-2T-701","SN990P-2T-702"]'::jsonb),
('C-02-02A', 303::bigint, 'ASUS ROG THOR 1000W Platinum II', 'PSU-ROG-1000P2', 7, 'SERIALIZED', '["SNTHOR-1000-01"]'::jsonb),
('D-01-01A', 401::bigint, 'LG UltraGear 27GS95QE-B 27" OLED 240Hz', 'MON-LG-27OLED', 9, 'SERIALIZED', '["SNLG27OLED-001","SNLG27OLED-002"]'::jsonb),
('D-01-01B', 402::bigint, 'Logitech G Pro X Superlight 2 Wireless', 'GEAR-LOG-GPX2', 14, 'BULK', '[]'::jsonb)
) AS seed(bin_id, sku_id, name, sku_code, quantity, tracking_type, serials_json)
WHERE NOT EXISTS (SELECT 1 FROM warehouse_map_bin_item LIMIT 1);
