# Temporal AML Lab – web demo (IE105)

[Tiếng Việt](#tiếng-việt) · [English](#english)

---

## Tiếng Việt

### Mục đích
Trang web này là bản demo tương tác cho báo cáo IE105 (phát hiện rửa tiền trên đồ thị giao dịch Elliptic, đánh giá theo thời gian). Trang cho người xem bấm vào các thí nghiệm chính của báo cáo (chia ngẫu nhiên và chia theo thời gian, Drift Replay, tín hiệu không nhãn, mô phỏng ngân sách cảnh báo, huấn luyện lại) mà không cần đọc cả báo cáo. Mọi số trên trang đều lấy từ các tệp CSV trong `results/` hoặc từ bảng trong báo cáo, và có nhãn nguồn.

### Cách xem
- Mở trực tiếp `docs/index.html` bằng cách bấm đúp. Trang là một tệp duy nhất (CSS, JS và dữ liệu nhúng sẵn), không cần mạng ngoài phần phông chữ Google Fonts (không có thì dùng phông hệ thống).
- Hoặc xem qua GitHub Pages: https://huynhki.github.io/ie105-aml-temporal/ (chỉ hoạt động sau khi bật Pages cho thư mục `/docs` của nhánh `main`).

### Cách dựng lại dữ liệu
Cần Node 18 trở lên, không cần `npm install` (chỉ dùng module có sẵn của Node).

```
node web/scripts/build_data.mjs <đường-dẫn-tới-báo-cáo.tex>
node web/scripts/check_data.mjs
```

- `build_data.mjs` đọc các CSV trong `results/reports_v2/` và `results/reports_v31/` cùng các bảng trong tệp `.tex`, ghi `web/data/*.json`, rồi chèn dữ liệu vào `docs/index.html` giữa cặp dấu `<!--DATA-->`.
- `check_data.mjs` đối chiếu dữ liệu với các số đã ghi trong báo cáo và thoát với mã 1 nếu có sai lệch. Lần chạy gần nhất: PASS 119, FLAG 4, FAIL 0.
- Dữ liệu gốc Elliptic không nằm trong repo.

### Đối chiếu mục trên web và báo cáo

| Mục web | Nội dung | Mục / Bảng / Hình trong báo cáo |
|---|---|---|
| A | Banner, bốn phát hiện chính, tóm tắt, kịch bản demo 2 phút | Tóm tắt; Bảng 5, 13 (các số ở thẻ phát hiện); Hình 1, 7 |
| B | Vấn đề và đóng góp, năm mô hình, sáu tín hiệu | Mục 1.4 (sec:scope); Bảng 1 (tab:rq) |
| C | Thí nghiệm 1 · Ảo giác của chia ngẫu nhiên | Mục 5.1 (RQ1); Bảng 5, 6, 8; Hình 1, 4 |
| D | Thí nghiệm 2 · Drift Replay | Mục 5.2–5.3; Bảng 7, 8, 10, A.1; Hình 2, 5 |
| E | Thí nghiệm 3 · Tín hiệu im lặng | Mục 5.3–5.4, 5.8–5.9; Bảng 10, 16, 19, 22–24; Hình 5, 9, 12 |
| F | Thí nghiệm 4 · Mô phỏng ngân sách cảnh báo | Mục 5.5 (RQ3); Bảng 11, 12, 18; Hình 6, 10 |
| G | Thí nghiệm 5 · Phòng huấn luyện lại | Mục 5.6–5.7 (RQ4); Bảng 13, 14, 15, 20, 21, D.1; Hình 7, 8, 11 |
| H | Kiểm chứng tổng quát hóa · AMLworld | Mục 5.10; Bảng 25; Hình 13 |
| I | Bảng điểm giả thuyết | Bảng 26 (tab:hypotheses); Bảng 1 |
| J | Quản trị mô hình | Mục 6; Bảng 27–30 |
| K | Hạn chế, hướng phát triển, tái lập | Mục 8 (hạn chế), Mục 9 (kết luận), Phụ lục E (app:repro) |

### Các FLAG về dữ liệu
Đây là bốn cảnh báo `check_data.mjs` in ra. Dữ liệu không bị sửa; chênh lệch được giữ nguyên và ghi chú trên trang (Mục K, "Ghi chú về dữ liệu").

1. **G4 – số tín hiệu có báo động nhầm:** Bảng 19 (5 seed, bootstrap) cho 4/6 tín hiệu, Bảng 10 (10 seed) cho 5/6 (ks_score có FPR 0.013). Cả hai được lưu trong `signals.json`, không gộp; mục E có nút chọn nguồn.
2. **G8 – lợi ích của lịch trig_outcome:** tính từ `performance_summary.csv` ra 74.48%, còn báo cáo viết "khoảng 75%". Trang hiển thị khoảng 63–75% như báo cáo; số liệu gốc không đổi.
3. **G9 – drift concept so với không drift:** TPR bằng nhau ở 5/6 tín hiệu; riêng shap_1mJaccard là 0.1 (concept) so với 0.05 (none). Báo cáo chỉ nêu psi_n_gt_025, SHAP-Spearman và KS.
4. **G13 – sổ rủi ro (Bảng 28) không có cột mức độ:** nên chỉ lọc theo mức được trên Bảng 29 (nhật ký phát hiện).

### Giới hạn của demo
- Mọi số được tính sẵn; trình duyệt không chạy mô hình nào.
- Dữ liệu nguồn không có PR-AUC theo từng mốc và không có bootstrap theo từng mốc, nên trang không vẽ hai thứ này (đường theo mốc dùng precision@20, F1, v.v.).
- Đường phục hồi khi huấn luyện lại chỉ có cho mốc 40–49 và 4 mô hình (LR, RF, XGB, MLP), lấy từ Bảng D.1 làm tròn 2 chữ số.
- Các lịch của notebook v3.1 chỉ chạy XGBoost với 3 seed, nên khoảng tin cậy rộng và kết luận ở đó chỉ mang tính thăm dò.
- Drift tiêm (v3.2) là nhân tạo, 3 seed; AMLworld là dữ liệu tổng hợp.
- Phần chữ lấy từ báo cáo (tóm tắt, hạn chế, sổ rủi ro, nhật ký phát hiện…) vẫn bằng tiếng Việt khi chuyển sang chế độ EN.

---

## English

### Purpose
This is the interactive demo for the IE105 report (anti-money-laundering detection on the Elliptic transaction graph, evaluated over time). It lets a reader click through the main experiments of the report (random vs temporal split, Drift Replay, label-free signals, alert-budget simulation, retraining) without reading the whole report. Every number on the page comes from a CSV in `results/` or a table in the report, and carries a source label.

### How to view
- Open `docs/index.html` by double-clicking it. It is a single file (CSS, JS and data embedded). The only external request is Google Fonts; without network the page falls back to system fonts.
- Or use GitHub Pages: https://huynhki.github.io/ie105-aml-temporal/ (this works only once Pages is enabled for the `/docs` folder of `main`).

### How to rebuild the data
Node 18 or newer. No `npm install` (Node built-ins only).

```
node web/scripts/build_data.mjs <path-to-report.tex>
node web/scripts/check_data.mjs
```

- `build_data.mjs` reads the CSVs in `results/reports_v2/` and `results/reports_v31/` and the tables in the `.tex` file, writes `web/data/*.json`, then injects the data into `docs/index.html` between the `<!--DATA-->` markers.
- `check_data.mjs` compares the data with the numbers stated in the report and exits with code 1 on a mismatch. Last run: PASS 119, FLAG 4, FAIL 0.
- The raw Elliptic data are not in the repo.

### Web section ↔ report map

| Web section | Content | Report section / table / figure |
|---|---|---|
| A | Hero, four key findings, abstract, 2-minute demo block | Abstract; Tables 5, 13 (numbers on the finding cards); Figures 1, 7 |
| B | Problem and contributions, five models, six signals | Section 1.4 (sec:scope); Table 1 (tab:rq) |
| C | Experiment 1 · The random-split illusion | Section 5.1 (RQ1); Tables 5, 6, 8; Figures 1, 4 |
| D | Experiment 2 · Drift Replay | Sections 5.2–5.3; Tables 7, 8, 10, A.1; Figures 2, 5 |
| E | Experiment 3 · Silent signals | Sections 5.3–5.4, 5.8–5.9; Tables 10, 16, 19, 22–24; Figures 5, 9, 12 |
| F | Experiment 4 · Alert-budget simulation | Section 5.5 (RQ3); Tables 11, 12, 18; Figures 6, 10 |
| G | Experiment 5 · Retraining lab | Sections 5.6–5.7 (RQ4); Tables 13, 14, 15, 20, 21, D.1; Figures 7, 8, 11 |
| H | Generalisation check · AMLworld | Section 5.10; Table 25; Figure 13 |
| I | Hypothesis scorecard | Table 26 (tab:hypotheses); Table 1 |
| J | Model governance | Section 6; Tables 27–30 |
| K | Limitations, future work, reproducibility | Section 8 (limitations), Section 9 (conclusion), Appendix E (app:repro) |

### Data FLAGs
These are the four FLAGs printed by `check_data.mjs`. The data are not altered; the differences are kept and noted on the page (section K, "Data notes").

1. **G4 – how many signals raise false alarms:** Table 19 (5 seeds, bootstrap) gives 4/6, Table 10 (10 seeds) gives 5/6 (ks_score has FPR 0.013). Both are stored in `signals.json` and not merged; section E has a switch for the source.
2. **G8 – benefit of the trig_outcome schedule:** computed from `performance_summary.csv` it is 74.48%, while the report says "about 75%". The page shows roughly 63–75% as in the report; the source values are unchanged.
3. **G9 – concept drift vs no drift:** TPR is equal for 5/6 signals; shap_1mJaccard differs (0.1 for concept, 0.05 for none). The report only cites psi_n_gt_025, SHAP-Spearman and KS.
4. **G13 – the risk register (Table 28) has no severity column:** so severity filtering is only possible on Table 29 (findings log).

### Limitations of the demo
- All numbers are precomputed; no model runs in the browser.
- The source data have no per-timestep PR-AUC and no per-timestep bootstrap, so the page does not draw them (per-step curves use precision@20, F1, etc.).
- Retraining recovery curves cover steps 40–49 and four models only (LR, RF, XGB, MLP), taken from Table D.1 rounded to 2 decimals.
- The v3.1 schedules ran XGBoost only, with 3 seeds, so intervals are wide and conclusions there are exploratory.
- Injected drift (v3.2) is artificial, with 3 seeds; AMLworld is synthetic data.
- Text taken from the report (abstract, limitations, risk register, findings log, etc.) stays in Vietnamese when the page is switched to EN.
