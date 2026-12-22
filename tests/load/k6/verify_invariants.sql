-- Chạy sau mỗi đợt k6 load / race / chaos test để kiểm chứng bất biến dữ liệu.
-- Thực thi vào đúng database tương ứng (dawn_inventory_db, dawn_order_db, dawn_payment_db).

-- 1. Kiểm tra tồn kho không bao giờ âm (chạy trên dawn_inventory_db)
SELECT id, sku_id, available_quantity, reserved_quantity
FROM inventory_items
WHERE available_quantity < 0 OR reserved_quantity < 0;

-- 2. Kiểm tra outbox bị kẹt / quá số lần retry chưa đẩy sang DLQ (chạy trên từng DB có outbox_events)
SELECT id, aggregate_type, event_type, attempts, status
FROM outbox_events
WHERE status <> 'SENT' AND attempts >= 5;
