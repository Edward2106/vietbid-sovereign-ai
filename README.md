# 🏛️ VietBid Sovereign AI

> **VNPT AI Hackathon – Sovereign Intelligence, NOW!**  
> **Track 1:** *The Dreamer* — **Topic 06:** *Procurement / Đấu thầu Công & Doanh nghiệp*

**VietBid Sovereign AI** là **Trợ lý AI có chủ quyền (Sovereign AI Copilot)** hỗ trợ doanh nghiệp Việt Nam tự động hóa quy trình thẩm định **Hồ sơ mời thầu điện tử (E-HSMT)**, phân tích quyết định **Go / No-Go**, kết xuất **Bảng Ma trận Tuân thủ (`.docx`)** và kiểm toán **Pre-flight Audit** trước giờ đóng thầu theo **Luật Đấu thầu số 22/2023/QH15**.

*An enterprise-grade Sovereign AI Copilot engineered for Vietnamese public & B2B procurement—transforming hundreds of pages of Vietnamese bidding documents (E-HSMT) into transparent Go/No-Go decisions, formatted Word Compliance Matrices, and zero-defect Pre-flight Audits entirely within sovereign infrastructure.*

---

## 🌟 1. Tổng quan Dự án | Project Overview

Mỗi năm hệ thống mạng đấu thầu quốc gia (*e-GP*) tiếp nhận hàng trăm nghìn gói thầu. Đội ngũ lập thầu thường mất **3–5 ngày** để đọc thủ công hàng trăm trang E-HSMT, nhưng vẫn dễ mắc các **lỗi loại trực tiếp đáng tiếc** (sai lệch 1 chữ số Mã số thuế, thư bảo lãnh dự thầu hết hiệu lực, hoặc thiếu chứng chỉ Kỹ sư trưởng).

**VietBid Sovereign AI** rút ngắn quy trình thẩm định xuống còn **dưới 3 phút** thông qua 4 bước khép kín:

1. **Tải & Trích xuất E-HSMT (`1. Upload & Extract`)**: Trích xuất văn bản và bảng biểu tiếng Việt thực tế từ file PDF bằng `pdfplumber` (sẵn sàng tích hợp **VNPT SmartReader OCR** cho PDF scan), phân đoạn ngữ nghĩa 1536 chiều vào PostgreSQL `pgvector` và quản lý trạng thái qua Redis.
2. **Phân tích Quyết định Go / No-Go (`2. Go / No-Go Intelligence`)**: Định lượng mức độ phù hợp (`0–100` điểm), đưa ra khuyến nghị điều hành (`NÊN THAM GIA` / `CÂN NHẮC` / `KHÔNG NÊN`) cùng 4 cảnh báo rủi ro đặc thù (bảo lãnh dự thầu, chứng chỉ nhân sự chủ chốt, điều khoản phạt tiến độ, chủ quyền dữ liệu).
3. **Ma trận Tuân thủ & Xuất Word (`3. Compliance Matrix .docx`)**: Đối chiếu từng yêu cầu của E-HSMT với hồ sơ năng lực doanh nghiệp (`Đạt`, `Cần bổ sung`, `Không đạt`) và kết xuất trực tiếp tệp Word **`.docx`** khổ ngang A4 định dạng chuẩn trình ký bằng `python-docx`.
4. **Kiểm toán Trước Giờ Đóng Thầu (`4. Legal Pre-flight Audit`)**: Chốt chặn rà soát 6 quy tắc pháp lý theo **Luật Đấu thầu 2023** trước khi ký số USB Token nộp trên e-GP, tự động chặn nộp (`FAILED`) khi phát hiện lỗi chí mạng.

---

## 🔐 2. Tại sao phải là Sovereign AI? | Why Sovereign AI?

Hồ sơ dự thầu (E-HSDT) chứa những tài sản thông tin tối mật của doanh nghiệp Việt Nam: **giá chào thầu chiến lược, báo cáo tài chính kiểm toán, hợp đồng tương tự, hồ sơ nhân sự chủ chốt (CCCD, bằng cấp, chứng chỉ) và kiến trúc kỹ thuật nội bộ**.

- **Không rò rỉ dữ liệu ra Public Cloud nước ngoài (*Zero External Data Leakage*):** Doanh nghiệp không thể tải tài liệu thầu mật lên các nền tảng Public LLM xuyên biên giới. VietBid Sovereign AI vận hành hoàn toàn nội bộ trên **VNPT Sovereign Cloud / On-Premise Docker**.
- **Tuân thủ Pháp lý Việt Nam (*Regulatory Compliance*):** Thiết kế đáp ứng **Nghị định 13/2023/NĐ-CP** về Bảo vệ dữ liệu cá nhân, **Luật Đấu thầu 2023 (22/2023/QH15)**, **Nghị định 24/2024/NĐ-CP**, và yêu cầu An toàn thông tin Cấp độ 3.
- **Tối ưu Ngữ cảnh Tiếng Việt Hành chính – Pháp lý:** Sẵn sàng kết nối trực tiếp hệ sinh thái **VNPT SmartReader OCR** và **VNPT Sovereign LLM** chuyên biệt cho văn bản pháp quy và biểu mẫu đấu thầu Việt Nam.

---

## 🏗️ 3. Kiến trúc & Công nghệ | Tech Stack & Architecture

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│        Frontend: React 19 + Vite + Tailwind CSS v4 + Nginx (:3000)          │
│   Overview  │  1. Upload HSMT  │  2. Go/No-Go  │  3. Matrix  │ 4. Pre-flight│
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │ Nginx Reverse Proxy (/api/*, /health)
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│             Backend: FastAPI + Pydantic v2 + Python 3.11 (:8000)            │
│  • pdfplumber (Real PDF & Table Parser)   • python-docx (A4 .docx Exporter) │
│  • Go/No-Go Scorer & Matrix Builder       • Pre-flight Legal Audit Engine   │
└──────────┬───────────────────────────┬──────────────────────────┬───────────┘
           │                           │                          │
           ▼                           ▼                          ▼
┌──────────────────────┐    ┌─────────────────────┐    ┌──────────────────────┐
│ PostgreSQL 16        │    │ Redis 7.2 Alpine    │    │ VNPT Sovereign AI    │
│ + pgvector (1536d)   │    │ Async Job Status    │    │ • VNPT SmartReader   │
│ tenders / chunks /   │    │ & Analysis Cache    │    │ • VNPT Sovereign LLM │
│ audit_logs (JSONB)   │    │                     │    │ (Offline Mock Ready) │
└──────────────────────┘    └─────────────────────┘    └──────────────────────┘
```

| Layer | Technology |
| :--- | :--- |
| **Frontend UI** | React 19, TypeScript, Vite 8, TanStack Router, Tailwind CSS v4, Radix UI, Lucide Icons, Nginx Alpine |
| **Backend API** | Python 3.11, FastAPI, Pydantic v2, SQLAlchemy 2, `httpx`, `pdfplumber`, `python-docx` |
| **Vector DB & Audit Store** | PostgreSQL 16 + `pgvector` (`vector(1536)` semantic chunks & `JSONB` immutable `audit_logs`) |
| **Caching & Job State** | Redis 7.2 Alpine (`job:tender:{id}` pipeline tracking & parsed E-HSMT caching) |
| **Sovereign AI Engine** | VNPT SmartReader OCR + VNPT Sovereign LLM connector (`USE_MOCK_LLM=true` offline mode built-in) |

---

## 🚀 4. Khởi chạy Nhanh | Quick Start (2 Commands)

Hệ thống tích hợp sẵn chế độ **`USE_MOCK_LLM=true`**, cho phép chạy thử nghiệm đầy đủ 100% tính năng **end-to-end offline** ngay lập tức mà không cần API key bên ngoài.

### Bước 1: Tạo tệp cấu hình môi trường (`.env`)

**Windows (CMD / PowerShell):**
```powershell
copy .env.example .env
```

**Linux / macOS / Git Bash:**
```bash
cp .env.example .env
```

### Bước 2: Khởi chạy toàn bộ hệ thống với Docker Compose
```bash
docker compose up --build -d
```

### 🔗 Truy cập Hệ thống | Service URLs
- **Giao diện Web (React + Nginx UI):** [http://localhost:3000](http://localhost:3000)
- **Tài liệu API (FastAPI Swagger UI):** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Kiểm tra trạng thái (Healthcheck):** [http://localhost:3000/health](http://localhost:3000/health)

---

## 🧪 5. Kịch bản Trình diễn Mẫu | Seeded Demo Profiles

Hệ thống đi kèm 02 bộ hồ sơ năng lực nhà thầu mẫu tại `data/company_profiles/` để chuyển đổi trực tiếp ngay trên thanh Sidebar:

| Hồ sơ Doanh nghiệp | Mã Profile | Kết quả Kỳ vọng (Demo Highlight) |
| :--- | :--- | :--- |
| **Công ty CP Công nghệ & Hạ tầng Số Sao Việt** | `profile_valid.json` | **Go/No-Go:** `NÊN THAM GIA` (`96–99/100`) • **Pre-flight Audit:** `ĐẠT (PASSED)` — Đủ điều kiện ký số nộp thầu e-GP. |
| **Công ty TNHH Giải pháp Tích hợp Đông Đô** | `profile_seeded_errors.json` | **Go/No-Go:** `KHÔNG NÊN` • **Pre-flight Audit:** `CHẶN NỘP (FAILED)` — Tự động bắt chính xác **03 lỗi loại trực tiếp**: *(1) Hết hạn bảo lãnh dự thầu*, *(2) Thiếu chứng chỉ Kỹ sư trưởng (CISSP/CKS)*, *(3) Sai lệch Mã số thuế giữa Đơn dự thầu & ĐKDN*. |

---

## 🔌 6. Tích hợp VNPT Sovereign AI Thực tế | Live VNPT API Mode

Để chuyển từ chế độ mô phỏng sang gọi trực tiếp API **VNPT SmartReader OCR** và **VNPT LLM**, cập nhật tệp `.env`:

```env
USE_MOCK_LLM=false
VNPT_API_KEY=your_vnpt_api_key_here
VNPT_TOKEN_ID=your_vnpt_token_id_here
VNPT_TOKEN_KEY=your_vnpt_token_key_here
VNPT_LLM_ENDPOINT=https://api.idg.vnpt.vn/llm-service/v1/chat/completions
VNPT_OCR_ENDPOINT=https://api.idg.vnpt.vn/smartreader-service/v1/ocr/document
```

Sau đó cập nhật lại container backend:
```bash
docker compose up --build -d backend
```

---

## 📂 7. Cấu trúc Thư mục | Repository Structure

```text
vietbid-sovereign-ai/
├── .env.example                 # Biến môi trường mẫu (Placeholder an toàn, không chứa secret)
├── .gitignore                   # Loại bỏ .env, node_modules, dist, __pycache__, file .docx tạm
├── docker-compose.yml           # Orchestration: postgres (pgvector), redis, backend, frontend
├── README.md                    # Tài liệu tổng quan dự án VNPT AI Hackathon
├── docs/
│   └── demo_script.md           # Kịch bản thuyết trình & demo 3 phút
├── db/
│   └── init.sql                 # Khởi tạo pgvector extension & bảng tenders, tender_chunks, audit_logs
├── data/
│   ├── company_profiles/        # Hồ sơ năng lực mẫu (profile_valid.json & profile_seeded_errors.json)
│   ├── sample_hsmt/             # Thư mục lưu trữ tạm E-HSMT tải lên
│   └── exports/                 # Thư mục xuất báo cáo Ma trận Tuân thủ (.docx)
├── backend/                     # FastAPI Service (:8000)
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── api/routes.py        # REST Endpoints (/health, /api/upload-hsmt, /api/analyze, /api/audit, /api/matrix/export)
│       ├── core/                # Config, PostgreSQL pgvector & Redis clients
│       ├── models/schemas.py    # Strict Pydantic v2 schemas
│       └── services/            # pdfplumber parser, VNPT AI wrapper, scorer, matrix builder, audit, docx exporter
└── frontend/                    # React + Vite + Tailwind SPA (:3000 -> Nginx :80)
    ├── Dockerfile               # Multi-stage Node 20 build -> Nginx Alpine runtime
    ├── nginx.conf               # SPA routing + Reverse Proxy /api/ & /health -> backend:8000
    └── src/
        ├── components/vietbid/  # AppShell, ProcurementProvider context & shared UI badges
        ├── lib/api.ts           # Typed FastAPI client with graceful offline fallback
        └── routes/              # /, /upload, /analysis, /compliance, /preflight
```

---

<p align="center">
  <b>VietBid Sovereign AI</b> • Built with ❤️ for <b>VNPT AI Hackathon – Sovereign Intelligence, NOW!</b>
</p>
