# Notebook

Cả sáu notebook đã chạy xong trên Kaggle (CPU) và lưu sẵn output. Thời gian là thời gian chạy đã đo.

| Notebook | Nội dung | Thời gian chạy (đã đo) |
|---|---|---|
| `ie105_v2_2_full.ipynb` | Thực nghiệm chính trên Elliptic: P0/P1/PV, 5 cấu hình mô hình, PSI/KS/SHAP, chính sách cảnh báo, bootstrap (10 seed) | 32.5 phút |
| `ie105_v2_3_rolling_models.ipynb` | Huấn luyện lại cuốn chiếu cho LR, RF, XGB, MLP (10 seed) | 153.4 phút |
| `ie105_v3_0_drift_bootstrap.ipynb` | Drift có điều kiện theo nhãn, cố định cấu hình phân tích (SHA-256), bootstrap F1/tín hiệu/chi phí (5 seed) | 9.6 phút |
| `ie105_v3_1_labels_cost_triggers.ipynb` | Nhãn thưa/trễ, chi phí huấn luyện lại, lịch huấn luyện lại theo tín hiệu, cửa sổ trượt (bản 3.1b, 3 seed) | 24.2 phút |
| `ie105_v3_2_injected_drift_autoencoder.ipynb` | Tiêm drift (covariate/concept/prior), autoencoder (3 seed) | 20.4 phút |
| `ie105_v3_3_amlworld.ipynb` | Bộ dữ liệu thứ hai (IBM AMLworld, bản 3.3c: đoạn thời gian liên tục; 3 seed) | 16.8 phút |

Chạy trên Kaggle: Add Data (`ellipticco/elliptic-data-set`; riêng v3.3: `ealtman2019/ibm-transactions-for-anti-money-laundering-aml`), rồi Run All.
