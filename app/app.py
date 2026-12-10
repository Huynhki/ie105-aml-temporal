"""Demo IE105: độ bền theo thời gian của mô hình phát hiện giao dịch rủi ro (Elliptic).
Chạy:  streamlit run app/app.py        (đọc các CSV trong thư mục results/ hoặc $IE105_RESULTS)
"""
import os
import pandas as pd
import streamlit as st

RES = os.environ.get("IE105_RESULTS", os.path.join(os.path.dirname(__file__), "..", "results"))
EVENT_T = 43
st.set_page_config(page_title="IE105 - AML theo thời gian", layout="wide")
st.title("Phát hiện giao dịch rủi ro (AML) theo thời gian")
st.caption("Đồ án IE105 - Huỳnh Tấn Kiệt (24520900). Dữ liệu: Elliptic (Weber và cộng sự, 2019). Mục đích học tập; không phải kết luận tuân thủ AML. k = 20 và các tỷ lệ chi phí là GIẢ ĐỊNH minh họa.")

@st.cache_data
def load(name):
    p = os.path.join(RES, name)
    return pd.read_csv(p) if os.path.exists(p) else None

tab1, tab2, tab3, tab4 = st.tabs(["Theo từng mốc", "Cố định và huấn luyện lại", "Chi phí cảnh báo", "Máy tính hòa vốn"])

with tab1:
    d = load("per_timestep.csv")
    if d is None:
        st.info("Thiếu results/per_timestep.csv (từ notebook v2.2).")
    else:
        protos = sorted(d.protocol.unique())
        proto = st.selectbox("Giao thức", protos, index=protos.index("PV") if "PV" in protos else 0)
        models = st.multiselect("Mô hình", sorted(d.model.unique()), default=sorted(d.model.unique()))
        metric = st.radio("Chỉ số", ["p_at_k", "f1"], horizontal=True, format_func=lambda x: "precision@20" if x == "p_at_k" else "F1 ở ngưỡng của giao thức")
        g = d[(d.protocol == proto) & d.model.isin(models)].groupby(["t", "model"])[metric].mean().unstack("model")
        st.line_chart(g)
        st.caption(f"Trung bình theo seed. Mốc {EVENT_T}: một chợ đen đóng cửa (Weber và cộng sự, 2019). Mốc 45 và 46 chỉ có 5 và 2 ca bất hợp pháp nên precision@20 bị chặn ở 0.25 và 0.10.")

with tab2:
    d = load("rolling_models_long.csv")
    if d is None:
        st.info("Thiếu results/rolling_models_long.csv (từ notebook v2.3).")
    else:
        ms = sorted(d.model.unique())
        m = st.selectbox("Mô hình", ms, index=ms.index("XGB") if "XGB" in ms else 0)
        g = d[d.model == m].assign(p=lambda x: x.tp_k / 20).groupby(["t", "setting"]).p.mean().unstack("setting")
        st.line_chart(g)
        post = d[(d.model == m) & (d.t >= EVENT_T)].groupby(["setting", "seed"]).tp_k.sum().div(20 * 7).groupby("setting").mean()
        st.write("precision@20 trung bình sau mốc 43:")
        st.dataframe(post.rename("precision@20").to_frame().style.format("{:.3f}"))
        st.caption("fixed: huấn luyện một lần trên mốc 1-29. rolling_D0 / rolling_D2: huấn luyện lại ở mỗi mốc với nhãn đến mốc t-1-D (D = độ trễ nhãn).")

with tab3:
    d = load("policies.csv")
    if d is None:
        st.info("Thiếu results/policies.csv (từ notebook v2.2).")
    else:
        per = st.radio("Giai đoạn", ["43-49", "35-42"], horizontal=True)
        r = st.select_slider("Tỷ lệ chi phí bỏ sót / chi phí một lần điều tra (r)", options=[5, 10, 20], value=10)
        col = f"cost_r{r}"
        g = d[d.period == per].groupby(["model", "policy"])[col].mean().reset_index()
        none = g[(g.model == "baseline") & (g.policy == "C_none")][col]
        piv = g[g.model != "baseline"].pivot(index="model", columns="policy", values=col)
        st.bar_chart(piv)
        if len(none):
            st.write(f"Không cảnh báo: **{none.iloc[0]:.1f}** mỗi mốc. Cột thấp hơn mức này mới rẻ hơn việc không cảnh báo.")

with tab4:
    st.write("Một cảnh báo làm chi phí thay đổi **1 - r x p** (p = xác suất cảnh báo đó đúng). Chỉ có lợi khi **p > 1/r**.")
    r = st.number_input("r (chi phí bỏ sót / chi phí điều tra)", min_value=1.0, value=10.0, step=1.0)
    p = st.slider("precision của cảnh báo (p)", 0.0, 1.0, 0.1, 0.01)
    st.metric("Điểm hòa vốn 1/r", f"{1 / r:.3f}")
    if p > 1 / r:
        st.success("Có lợi: cảnh báo này làm chi phí giảm.")
    else:
        st.warning("Không có lợi: chi phí điều tra lớn hơn phần bỏ sót tránh được.")
