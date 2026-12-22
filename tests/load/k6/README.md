# Load, Race Condition & Chaos Tests (`tests/load/k6/`)

Quy trình 3 bước cho mọi bài test tải & đồng thời:

1. **Setup SQL:** Chuẩn bị dữ liệu test sạch (ví dụ tồn kho cố định `stock = 10`, voucher `usage_limit = 1`).
2. **Chạy k6 Storm / Chaos:** Bắn request đồng thời qua Gateway (`http://localhost:8080` hoặc port-forward k3d).
   ```powershell
   docker run --rm -i --network host -v "${PWD}/tests/load/k6:/scripts" grafana/k6 run /scripts/flash_sale_race.js
   ```
3. **Verify SQL (`verify_invariants.sql`):** Kiểm tra tuyệt đối không âm kho, không vượt hạn mức voucher, không rò rỉ SAGA/outbox mồ côi.
