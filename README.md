# Phát hiện giao dịch rủi ro (AML) theo thời gian: độ bền, giải thích và giám sát rủi ro mô hình

Đồ án IE105 (Nhập môn bảo đảm và an ninh thông tin), Trường Đại học Công nghệ Thông tin, ĐHQG-HCM.
Sinh viên: Huỳnh Tấn Kiệt (MSSV 24520900). Giảng viên hướng dẫn: PGS.TS Nguyễn Tấn Cầm.

> **Mục đích học tập.** Repo này không phải một hệ thống AML sẵn sàng triển khai và không đưa ra kết luận pháp lý về tuân thủ AML của bất kỳ tổ chức nào. Các giá trị k = 20 (ngân sách cảnh báo) và các tỷ lệ chi phí r, c là **giả định minh họa**.

## Câu hỏi
Một mô hình học máy bắt giao dịch bất hợp pháp có còn hoạt động khi hành vi giao dịch thay đổi theo thời gian không?

1. Chia ngẫu nhiên có thổi phồng điểm so với chia theo thời gian không, và hiệu năng sụt ở đâu? (RQ1)
2. Các tín hiệu drift không cần nhãn (PSI, KS trên điểm số, độ lệch giải thích SHAP) có báo trước sự sụt không? (RQ2)
3. Đánh giá theo ngân sách cảnh báo và chi phí cho thấy điều gì mà F1 không cho thấy? (RQ3)
4. (thăm dò) Huấn luyện lại với nhãn trễ có phục hồi khả năng xếp hạng không? (RQ4)

## Kết quả chính (Elliptic; số liệu đầy đủ và khoảng tin cậy trong báo cáo)
- Chia ngẫu nhiên làm PR-AUC của Random Forest cao hơn 0.190 so với chia theo thời gian (0.9835 so với 0.7937; mười seed cùng chiều).
- Sau mốc 43 (một chợ đen đóng cửa), mọi mô hình tĩnh gần như mất khả năng phát hiện (PR-AUC 0.033-0.057, tỷ lệ nền 0.0253). Khi bootstrap theo mốc, precision@20 của chúng không tách khỏi mức ngẫu nhiên.
- Cả sáu tín hiệu giám sát không cần nhãn không báo động ở mốc sụt nào (TPR = 0 trên năm mốc).
- Huấn luyện lại với nhãn (trễ 0 hoặc 2 mốc) phục hồi precision@20 sau mốc 43 với XGBoost (0.040 lên 0.504 và 0.385), Random Forest (0.028 lên 0.437 và 0.326), MLP (0.100 lên 0.266 và 0.206), nhưng không chắc chắn với Logistic Regression.
- Các kết luận mới được kiểm chứng trên một bộ dữ liệu thật (Elliptic); IBM AMLworld (dữ liệu tổng hợp) chỉ dùng ở mức thăm dò. Xem mục "Hạn chế" trong báo cáo.

## Cấu trúc
```
notebooks/   6 notebook đã chạy xong, lưu sẵn output (xem notebooks/README.md để biết thứ tự và thời gian chạy)
results/     preregistration.json (cấu hình phân tích cố định trước khi chạy, v3.0); CSV xuất từ notebook (nếu có)
app/app.py   demo Streamlit: streamlit run app/app.py
docs/        index.html: trang web demo (Temporal AML Lab), mở trực tiếp hoặc qua GitHub Pages
web/         script sinh dữ liệu JSON cho trang web, bộ kiểm tra số liệu, kịch bản demo (xem web/README.md)
config.yaml  tài liệu hóa các tham số
requirements.txt
LICENSE      giấy phép MIT cho mã nguồn
```

## Cách chạy
1. Trên Kaggle, tạo notebook từ tệp trong `notebooks/`, rồi **Add Data** `ellipticco/elliptic-data-set` (riêng notebook v3.3: `ealtman2019/ibm-transactions-for-anti-money-laundering-aml`).
2. Bấm **Run All**. Mỗi notebook xuất thư mục `reports_*` và tệp `reports_*_bundle.zip`.
3. Biến môi trường tùy chọn (đặt trước khi chạy): `IE105_N_SEEDS`, `IE105_B_BOOT`, `IE105_ROLL_SEEDS`, `IE105_MODELS`, `IE105_NEG_FRAC`, `AML_CSV`, `ELLIPTIC_DIR`.
4. Demo: chép các CSV xuất từ notebook vào `results/` (xem `results/README.md`) rồi chạy `streamlit run app/app.py`.

## Dữ liệu (không có trong repo)
- **Elliptic Data Set**: https://www.kaggle.com/datasets/ellipticco/elliptic-data-set. Giấy phép phi thương mại (Attribution-NonCommercial). Trích dẫn: Weber et al. (2019), *Anti-Money Laundering in Bitcoin: Experimenting with Graph Convolutional Networks for Financial Forensics*, KDD '19 Workshop on Anomaly Detection in Finance, arXiv:1908.02591.
- **IBM AMLworld** (dữ liệu tổng hợp): Altman et al. (2023), *Realistic Synthetic Financial Transactions for Anti-Money Laundering Models*, NeurIPS 2023 Datasets and Benchmarks, arXiv:2306.16424. Kiểm tra giấy phép trên trang dataset trước khi dùng.
- Không đưa dữ liệu gốc vào repo (`.gitignore` đã chặn).

## Khả năng tái lập
Seed cố định; phiên bản thư viện trong `requirements.txt`; mỗi notebook in phiên bản thư viện và cấu hình ở cuối và đã lưu sẵn output. Thời gian chạy trong `notebooks/README.md` lấy từ lần chạy trên Kaggle (CPU). PyTorch được dùng cho MLP và autoencoder; nếu không có, notebook báo rõ và dùng sklearn (chỉ để chạy thử, không dùng cho báo cáo).

## Giấy phép mã nguồn
Mã nguồn dùng giấy phép MIT (xem tệp `LICENSE`). Dữ liệu Elliptic và AMLworld theo giấy phép riêng của từng bộ dữ liệu.
