# 🎤 Kịch bản Demo 3 Phút — VietBid Sovereign AI (VNPT AI Hackathon)

## Bối cảnh Mở đầu (20 giây)
> "Mỗi năm Việt Nam có hàng trăm nghìn gói thầu trên Hệ thống mạng đấu thầu quốc gia (e-GP). Một bộ E-HSMT dày hàng trăm trang khiến kỹ sư lập thầu mất 3–5 ngày bóc tách thủ công, và chỉ cần **1 lỗi hành chính nhỏ** như lệch 1 chữ số Mã số thuế hay chứng chỉ nhân sự hết hạn là doanh nghiệp bị loại trực tiếp, mất cơ hội hàng chục tỷ đồng. Đồng thời, doanh nghiệp không thể đưa hồ sơ tài chính và kỹ thuật mật lên ChatGPT do rủi ro lộ lọt dữ liệu. Đó là lý do chúng tôi xây dựng **VietBid Sovereign AI** trên nền tảng **VNPT SmartReader & VNPT Sovereign LLM**."

---

## Phần 1: Bóc tách E-HSMT & Hồ sơ Đạt Chuẩn (`profile_valid`) (60 giây)
1. Mở **Trang chủ (`http://localhost:8501`)**: Chỉ nhanh vào 4 đèn trạng thái xanh (`FastAPI`, `PostgreSQL + pgvector`, `Redis`, `VNPT AI Mode`).
2. Chuyển sang **Bước 1: Upload E-HSMT**:
   - Chọn gói thầu mẫu quốc gia `IB2600489125-00` (hoặc tải lên một tệp PDF HSMT bất kỳ).
   - Chọn **`profile_valid` (Công ty CP Công nghệ & Hạ tầng Số Sao Việt)**.
   - Nhấn **"🚀 Bóc tách E-HSMT & Phân tích Toàn diện"**.
   - Chỉ rõ hệ thống bóc tách Mã gói thầu, Giá gói thầu `75 tỷ VNĐ`, Bảo đảm dự thầu `1,5 tỷ VNĐ` và lưu `8 chunks` vector 1536 chiều vào `pgvector`.
3. Chuyển sang **Bước 2: Go/No-Go Dashboard**:
   - Điểm tổng hợp đạt **98/100 — KHUYẾN NGHỊ DỰ THẦU (GO)** với nhận định chiến lược từ VNPT Sovereign LLM và thanh điểm 5 trụ cột.
4. Chuyển sang **Bước 3: Compliance Matrix**:
   - Nhấn **"📝 Khởi tạo File Word (.docx) Chuẩn Hồ sơ Dự thầu"**, sau đó tải tệp `.docx` mở trực tiếp cho Ban Giám khảo xem bảng biểu tiếng Việt được tô màu trạng thái chuẩn chỉnh.

---

## Phần 2: Phát hiện 3 Lỗi Loại Trực Tiếp bằng Pre-flight Audit (`profile_seeded_errors`) (75 giây)
1. Chuyển sang **Bước 4: Pre-flight Audit**:
   - Đầu tiên xem kết quả với `profile_valid`: Hệ thống báo **✅ VƯỢT QUA KIỂM TRA PRE-FLIGHT (PASSED)**.
2. Đổi sang bộ hồ sơ **`profile_seeded_errors` (Công ty TNHH Giải pháp Tích hợp Đông Đô)**:
   - Hệ thống lập tức chuyển sang trạng thái đỏ **⛔ CHẶN NỘP THẦU (FAILED)** và chỉ đích danh **03 lỗi chí mạng** trước khi nhà thầu bấm ký số USB Token:
     1. **Bảo lãnh dự thầu hết hạn:** Hết hạn từ `2026-11-30` (trước ngày đóng thầu `2026-12-28`) và chỉ có hiệu lực 60/90 ngày.
     2. **Sai lệch Mã số thuế:** Đơn dự thầu ghi `0106654321` nhưng Giấy ĐKDN đính kèm là `0106654399`.
     3. **Thiếu chứng chỉ nhân sự chủ chốt:** Kiến trúc sư Hệ thống & ATTT Ngô Quang Huy không có chứng chỉ bảo mật bắt buộc `CISSP` hoặc `CKS` (kèm cảnh báo chứng chỉ `CCNA` hết hạn của Trưởng nhóm Hạ tầng).
3. Quay nhẹ lại **Bước 2 (Go/No-Go Dashboard)** với hồ sơ lỗi để cho thấy điểm số tự động tụt xuống mức **NO-GO** đồng nhất xuyên suốt toàn hệ thống.

---

## Kết luận (25 giây)
> "Với **VietBid Sovereign AI**, thời gian thẩm định HSMT giảm từ **5 ngày xuống còn 3 phút**, ngăn chặn 100% lỗi loại thầu sơ đẳng, và toàn bộ dữ liệu đấu thầu nhạy cảm được bảo vệ tuyệt đối trong biên giới dữ liệu Việt Nam trên hạ tầng **VNPT Sovereign AI**."
