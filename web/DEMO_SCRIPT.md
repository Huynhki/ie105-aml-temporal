# Kịch bản demo 2 phút

Mở `docs/index.html` ở chế độ tiếng Việt (nút **VI** ở góc phải). Thời gian dưới đây là gợi ý; nói chậm hơn thì bỏ bớt câu cuối của mỗi bước.

Có thể bấm nút "▶ Xem bản demo 2 phút" ở mục A để trang tự chạy 4 bước (có nút Trước / Tiếp / Dừng), nhưng khi trình bày trực tiếp thì nên tự bấm theo các bước dưới đây.

---

### 0:00–0:30 · Ảo giác của chia ngẫu nhiên (mục C)
**Bấm:** cuộn tới mục C "Thí nghiệm 1 · Ảo giác của chia ngẫu nhiên" (hoặc bấm THÍ NGHIỆM trên thanh menu). Ở nhóm "Mô hình" chọn **RF**, ở nhóm "Chỉ số" chọn **PR-AUC**. Chỉ vào hai cột "Ngẫu nhiên (P0)" và "Theo thời gian (P1)".

**Nói:** "Với Random Forest, chia ngẫu nhiên cho PR-AUC khoảng 0.98, còn chia theo thời gian chỉ còn khoảng 0.79, chênh khoảng 0.19 và cả 10 seed cùng chiều. Điều này gợi ý chia ngẫu nhiên có thể làm điểm số cao hơn thực tế. Tuy nhiên kết quả này không lặp lại trên AMLworld, nên em không khái quát hơn."

### 0:30–1:05 · Drift Replay qua mốc 43 (mục D)
**Bấm:** cuộn xuống mục D "Thí nghiệm 2 · Drift Replay". Kéo thanh "Mốc thời gian" về khoảng 38, rồi bấm **▶ Play**. Để chạy qua mốc 43 (trang tự chạy chậm lại ở mốc 42–44), nhìn dòng trạng thái. Bấm **⏸ Dừng** nếu cần dừng lại.

**Nói:** "Khi chạy qua mốc 43, dòng trạng thái chuyển sang 'Mô hình: SỤP' còn số tín hiệu báo động vẫn là 0/6. Mốc 45 và 46 chỉ có 5 và 2 ca bất hợp pháp nên em không xét. Ở đây độ chính xác giảm mạnh nhưng các tín hiệu không nhãn không báo gì."

### 1:05–1:30 · Tín hiệu im lặng (mục E)
**Bấm:** cuộn tới mục E "Thí nghiệm 3 · Tín hiệu im lặng". Ở khối "E1 · Sáu tín hiệu trên sự kiện thật (mốc 43)" chỉ vào heatmap TPR. Tiếp theo, ở khối "E2 · Thí nghiệm tiêm drift", chọn nhóm "Loại drift tiêm" là **concept**.

**Nói:** "TPR bằng 0 ở cả sáu tín hiệu trên cả năm mốc sụt. Trong thí nghiệm tiêm drift, các tín hiệu chỉ tăng với drift covariate, tức loại ít gây hại, còn drift concept giống mức nền. Đây là thí nghiệm nhân tạo với 3 seed nên em xem đó là gợi ý, chưa phải kết luận."

### 1:30–1:50 · Huấn luyện lại (mục G)
**Bấm:** cuộn tới mục G "Thí nghiệm 5 · Phòng huấn luyện lại". Chọn **Mô hình** = XGB, **Chế độ** = D0 (huấn luyện lại bằng nhãn mới). Chỉ vào biểu đồ "Đường phục hồi precision@20 theo mốc (mốc 40–49)" và biểu đồ cột "precision@20 trung bình mốc 43–49 theo chế độ".

**Nói:** "Với XGBoost, precision@20 trung bình mốc 43–49 tăng từ 0.040 lên khoảng 0.504 khi huấn luyện lại có nhãn mới (D = 0). Các lịch kích hoạt theo tín hiệu thu được khoảng 63–75% lợi ích với 2 lần huấn luyện lại thay vì 15, nhưng chậm khoảng ba mốc. Phần lịch chỉ chạy XGBoost với 3 seed nên em coi là thăm dò."

### 1:50–2:00 · Kết và giới hạn (mục K)
**Bấm:** cuộn tới mục K "Hạn chế, hướng phát triển, tái lập" (hoặc bấm **HẠN CHẾ** trên menu).

**Nói:** "Các số trên trang đều tính sẵn từ báo cáo, trình duyệt không chạy lại mô hình; drift tiêm là nhân tạo và AMLworld là dữ liệu tổng hợp. Em xin dừng ở đây và nhận câu hỏi."

---

## Chế độ trình bày
- Nút **CHẾ ĐỘ TRÌNH BÀY (P)** ở thanh đầu trang (hoặc phím **P**) bật/tắt chế độ trình bày; khi đang bật có nút **THOÁT TRÌNH BÀY (P)** ở góc phải trên.
- Trong chế độ trình bày: **→ / ↓ / PageDown** sang mục kế tiếp, **← / ↑ / PageUp** về mục trước, **Esc** thoát. Phím mũi tên không đổi mục khi con trỏ đang ở một nút hoặc ô nhập, nên bấm ra vùng trống trước khi dùng.
- Phím P không hoạt động khi đang gõ trong ô nhập hoặc ô chọn.
- Nên thử trước một lần trên máy chiếu thật để kiểm tra kích thước chữ và việc biểu đồ vẽ lại khi bật chế độ trình bày.
