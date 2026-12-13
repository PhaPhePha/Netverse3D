# Hệ Thống Kiểm Thử Tải & Nghiệm Thu NFR (`tools/stress-test`)

- **Đồng phụ trách:** Phan Gia Huy (Module 6 – QA Lead) & Nguyễn Hoàng Pha (Module 1 – Game Server Lead)

Thư mục này chứa toàn bộ kịch bản đo kiểm thực nghiệm để xuất biểu đồ đưa vào **Báo cáo Đánh giá Hiệu năng (Performance Evaluation Report)** ở Tuần 11–12.

## 1. Bốn Bài Kiểm Định Bắt Buộc Theo Đề Cương

| Bài kiểm định | Kịch bản thực thi | Ngưỡng đạt (Pass Criteria) |
| :--- | :--- | :--- |
| **1. Tải phòng 100 CCU** | Mở 100 kết nối WebSocket giả lập vào cùng 1 phòng, gửi di chuyển `10Hz` liên tục. | `p95 state-update < 200 ms`, server không sập/rò rỉ RAM. |
| **2. Đồ họa thực tế `>= 30 FPS`** | Trong lúc 99 bots của Bài 1 đang chạy, mở trình duyệt Chrome/Edge thật vào làm người thứ 100 + kiểm tra chế độ Low Quality trên Mobile. | `>= 30 FPS` trên Desktop tham chiếu (ghi kèm thông số CPU/GPU/RAM vào báo cáo). |
| **3. Tranh ghế & PayOS Replay** | 50 bots bấm chiếm cùng `seat-01` đồng thời; bắn 20 PayOS Webhooks trùng `orderCode` cùng lúc. | Đúng 1 bot chiếm được ghế; đúng 1 lần cộng giờ Entitlement (0 lỗi cấp trùng). |
| **4. Cô lập tải AI & REST API** | Bắn 15 request AI+TTS làm đầy hàng đợi trong khi phòng có 100 người và đo các REST API thường. | Non-AI REST API `p95 < 500 ms`; Game tick không giật; xuất đủ 4 chỉ số trễ AI. |

## 2. Cài đặt & Chạy `k6` trên Windows
```powershell
# Cài đặt Grafana k6 một lần trên máy test
winget install k6 --source winget

# Chạy bộ kịch bản kiểm thử tự động (sau khi bật hệ thống ở cổng :8080)
k6 run tools/stress-test/k6-100ccu-and-payos-replay.js
```
