# 🎤 Kịch bản Demo 3 Phút — VietBid Sovereign AI (VNPT AI Hackathon)

> **Cuộc thi:** VNPT AI Hackathon – Sovereign Intelligence, NOW!  
> **Hạng mục:** Track 1: The Dreamer — Topic 06: Procurement / Đấu thầu

---

## 1. Bối cảnh Mở đầu (20 giây)
> "Mỗi năm Việt Nam có hàng trăm nghìn gói thầu trên Hệ thống mạng đấu thầu quốc gia (e-GP). Một bộ E-HSMT dày hàng trăm trang khiến kỹ sư lập thầu mất 3–5 ngày bóc tách thủ công, và chỉ cần **1 lỗi hành chính nhỏ** như lệch 1 chữ số Mã số thuế hay chứng chỉ nhân sự hết hạn là doanh nghiệp bị loại trực tiếp. Đồng thời, doanh nghiệp không thể đưa giá chào thầu và báo cáo tài chính mật lên Public LLM nước ngoài do rủi ro rò rỉ dữ liệu và vi phạm Nghị định 13/2023/NĐ-CP. Đó là lý do chúng tôi xây dựng **VietBid Sovereign AI** trên nền tảng **VNPT SmartReader & VNPT Sovereign LLM**."

---

## 2. Đăng nhập 1-Click & Thẩm định Hồ sơ Đạt Chuẩn (`Sao Việt`) (70 giây)
1. Mở **`http://localhost:3000/login`**:
   - Giới thiệu giao diện đăng nhập doanh nghiệp B2B với 3 cam kết bảo mật Sovereign AI.
   - Nhấn nút **`🚀 Trải nghiệm nhanh (Tài khoản Demo)`** để đăng nhập tức thì với vai trò **Nguyễn Ngọc Kỳ • Giám đốc Đấu thầu** (Công ty CP Công nghệ & Hạ tầng Số Sao Việt).
2. Chuyển sang **1. Tải & Trích xuất HSMT (`/upload`)**:
   - Tải lên tệp PDF E-HSMT tiếng Việt thực tế (hoặc chọn bộ E-HSMT mẫu) và nhấn **"Trích xuất PDF & Phân tích AI"**.
   - Chỉ rõ `pdfplumber` bóc tách số trang, số ký tự, tách đoạn vector 1536 chiều lưu vào PostgreSQL `pgvector` và cập nhật Redis Job `COMPLETED`.
3. Chuyển sang **2. Phân tích Go / No-Go (`/analysis`)**:
   - Chỉ vào đồng hồ điểm phù hợp đạt **`96–99/100` — `NÊN THAM GIA`**, tóm tắt điều hành AI theo 5 trụ cột năng lực và 4 cảnh báo rủi ro đặc thù.
4. Chuyển sang **3. Ma trận Tuân thủ (`/compliance`)**:
   - Lọc nhanh trạng thái `Đạt` / `Cần bổ sung` / `Không đạt` và nhấn **"Tải xuống Ma trận Tuân thủ (.docx)"** để tải trực tiếp biểu mẫu Word A4 khổ ngang từ FastAPI (`python-docx`).

---

## 3. Chặn 3 Lỗi Loại Trực Tiếp bằng Pre-flight Audit (`Đông Đô`) (65 giây)
1. Chuyển sang **4. Kiểm toán Pre-flight (`/preflight`)**:
   - Với hồ sơ **Sao Việt (`profile_valid`)**: Hệ thống hiển thị banner xanh **`ĐẠT (PASSED) — HỒ SƠ HỢP LỆ, ĐỦ ĐIỀU KIỆN KÝ SỐ NỘP THẦU E-GP`**.
2. Tại góc dưới thanh Sidebar trái, chuyển đổi hồ sơ doanh nghiệp sang **Đông Đô (`profile_seeded_errors` — 3 lỗi nghiêm trọng)**:
   - Hệ thống tự động gọi `POST /api/audit`, chuyển sang banner đỏ **`CHẶN NỘP (FAILED) — PHÁT HIỆN 3 LỖI LOẠI TRỰC TIẾP`** và chỉ đích danh 3 vi phạm theo Luật Đấu thầu 2023 trước khi ký số USB Token:
     1. **Hết hạn bảo lãnh dự thầu:** Hết hạn ngày `2026-11-30` (trước ngày đóng thầu `2026-12-28`), chỉ đạt 60/90 ngày hiệu lực.
     2. **Thiếu chứng chỉ Kỹ sư trưởng:** Nhân sự Ngô Quang Huy chưa có chứng chỉ bảo mật bắt buộc (`CISSP` / `CKS`).
     3. **Sai lệch Mã số thuế:** Đơn dự thầu khai `0106654321` không khớp với Giấy chứng nhận ĐKDN `0106654399`.

---

## 4. Kết luận (25 giây)
> "Với **VietBid Sovereign AI**, thời gian thẩm định E-HSMT giảm từ **5 ngày xuống còn dưới 3 phút**, chặn đứng 100% lỗi loại thầu sơ đẳng, và bảo vệ tuyệt đối chủ quyền dữ liệu doanh nghiệp Việt Nam trên hạ tầng **VNPT Sovereign Cloud**."
