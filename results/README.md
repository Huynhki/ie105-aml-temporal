# Thư mục kết quả

- `preregistration.json`: cấu hình phân tích được cố định trước khi chạy ở notebook v3.0. SHA-256 của nội dung tệp: `c595b3982ae81e2e81b0692b855038aa2a3eedb224b8494634d5b29b26e6f183` (cùng giá trị notebook in ra).
- Kết quả dạng bảng nằm sẵn trong output của từng notebook (thư mục `notebooks/`). Các CSV xuất ra thư mục `reports_*` và gói `reports_*_bundle.zip` khi chạy lại notebook trên Kaggle.

Để chạy demo (`app/app.py`), chép các CSV sau vào thư mục này:

| Tệp | Lấy từ | Dùng cho |
|---|---|---|
| `per_timestep.csv` | `reports_v2/` (notebook v2.2) | Tab 1: hiệu năng theo mốc |
| `rolling_models_long.csv` | `reports_v23/` (notebook v2.3) | Tab 2: cố định so với huấn luyện lại |
| `policies.csv` | `reports_v2/` (notebook v2.2) | Tab 3: chi phí chính sách cảnh báo |

Demo vẫn chạy khi thiếu tệp (tab tương ứng sẽ báo thiếu).

CSV đã có sẵn trong repo (chỉ là số liệu tổng hợp, không có dữ liệu gốc Elliptic):
- `reports_v2/`: xuất từ notebook v2.2
- `reports_v31/`: xuất từ notebook v3.1
