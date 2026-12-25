<div align="center">

# 🏛️ VietBid Sovereign AI

### Sovereign AI Copilot for Vietnamese Public & Enterprise Procurement (E-HSMT)

[![Live Web Demo](https://img.shields.io/badge/Live_Demo-vietbid--sovereign--ai.vercel.app-0F172A?style=for-the-badge&logo=vercel&logoColor=white)](https://vietbid-sovereign-ai.vercel.app)
[![VNPT AI Hackathon](https://img.shields.io/badge/VNPT_AI_Hackathon-Track_1:_The_Dreamer-0052CC?style=for-the-badge)](https://github.com/Edward2106/vietbid-sovereign-ai)
[![Topic 06](https://img.shields.io/badge/Topic_06-Procurement_%2F_%C4%90%E1%BA%A5u_Th%E1%BA%A7u-0284C7?style=for-the-badge)](https://github.com/Edward2106/vietbid-sovereign-ai)
[![Decree 13/2023/ND-CP](https://img.shields.io/badge/Decree_13%2F2023%2FND--CP-Sovereign_Compliant-059669?style=for-the-badge)](https://github.com/Edward2106/vietbid-sovereign-ai)

🚀 **Live Web Demo (Vercel):** **[https://vietbid-sovereign-ai.vercel.app](https://vietbid-sovereign-ai.vercel.app)** *(1-Click Judge Demo Login ready)*

[![Docker Compose](https://img.shields.io/badge/Docker-Compose_Ready-2496ED?style=flat-square&logo=docker&logoColor=white)](./docker-compose.yml)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)](./backend)
[![React 19](https://img.shields.io/badge/React_19-Vite_%2B_Tailwind_v4-61DAFB?style=flat-square&logo=react&logoColor=0F172A)](./frontend)
[![PostgreSQL pgvector](https://img.shields.io/badge/PostgreSQL_16-pgvector_(1536d)-336791?style=flat-square&logo=postgresql&logoColor=white)](./db/init.sql)
[![Redis](https://img.shields.io/badge/Redis-7.2_Alpine-DC382D?style=flat-square&logo=redis&logoColor=white)](./docker-compose.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](./LICENSE)

</div>

---

## 📋 Overview | Tổng quan Dự án

> **Competition:** **VNPT AI Hackathon – Sovereign Intelligence, NOW!**  
> **Category:** **Track 1: The Dreamer** — **Topic 06: Procurement / Đấu thầu**  
> **Live Web Demo:** **[https://vietbid-sovereign-ai.vercel.app](https://vietbid-sovereign-ai.vercel.app)**

**🇬🇧 English Summary:**  
**VietBid Sovereign AI** is an enterprise B2B Sovereign AI Copilot designed for Vietnamese contractors participating in public and corporate tenders (*E-HSMT / E-HSDT*). Every year, hundreds of thousands of tenders are published on Vietnam's National e-Procurement System (*e-GP*). Bid teams spend **3–5 days** manually reviewing 100+ page Vietnamese PDFs—yet single administrative oversights (an expired bid bond, a missing Chief Engineer certificate, or a 1-digit tax code mismatch) trigger immediate disqualification. At the same time, enterprises cannot upload confidential bid pricing, audited financial statements, or personnel dossiers to foreign Public LLMs. **VietBid Sovereign AI** solves both challenges by running an end-to-end procurement intelligence pipeline inside **VNPT Sovereign Cloud / On-Premise Docker**, reducing bid review to **under 3 minutes** with zero cross-border data exposure.

**🇻🇳 Tóm tắt Tiếng Việt:**  
**VietBid Sovereign AI** là **Trợ lý AI có chủ quyền (Sovereign AI Copilot)** hỗ trợ doanh nghiệp Việt Nam tự động hóa toàn diện quy trình thẩm định **Hồ sơ mời thầu điện tử (E-HSMT)** theo **Luật Đấu thầu số 22/2023/QH15** và **Nghị định 24/2024/NĐ-CP**. Hệ thống bóc tách trực tiếp văn bản và bảng biểu từ file PDF tiếng Việt, chấm điểm quyết định **Go / No-Go (`0–100`)**, xuất biểu mẫu **Bảng Ma trận Tuân thủ (`.docx`)** chuẩn trình ký, và thực hiện **Kiểm toán Pre-flight Audit** chặn đứng các lỗi loại trực tiếp trước khi ký số USB Token trên *e-GP*—đảm bảo **100% dữ liệu giá thầu, tài chính và pháp lý** được xử lý khép kín nội địa tuân thủ **Nghị định 13/2023/NĐ-CP**.

---

## ✨ Key Features | 5 Phân hệ Nghiệp vụ Cốt lõi

| # | Module / Phân hệ | Core Capabilities & Business Value |
| :-: | :--- | :--- |
| **01** | **Enterprise B2B Login**<br/>*(`/login` — 1-Click Demo)* | Split-screen *"VNPT Sovereign Blue"* portal featuring a **1-Click Judge Demo CTA** (`Nguyễn Ngọc Kỳ • Giám đốc Đấu thầu`), persistent client session (`localStorage`), route protection, header profile menu, and enterprise account-request modal. |
| **02** | **E-HSMT Document Parser**<br/>*(`pdfplumber` + SmartReader)* | Extracts real Vietnamese text and structured tables from uploaded `.pdf` / `.docx` files via `pdfplumber`, integrates with **VNPT SmartReader OCR** for scanned documents, embeds `1536d` semantic chunks into `pgvector`, and tracks job state in **Redis**. |
| **03** | **Go / No-Go Intelligence**<br/>*(`0–100` Score & Risk Alerts)* | Computes quantitative bid suitability (`0–100`), renders a visual suitability gauge, delivers executive AI rationale (`NÊN THAM GIA` / `CÂN NHẮC` / `KHÔNG NÊN`) across 5 capability pillars, and flags 4 specific contractual/compliance risks (bid bond, key personnel, delay penalties, data sovereignty). |
| **04** | **Compliance Matrix & Word Export**<br/>*(`python-docx` A4 Landscape)* | Maps 8 core E-HSMT evaluation criteria against contractor profiles (`Đạt`, `Cần bổ sung`, `Không đạt`) with diacritic-insensitive Vietnamese search and 1-click download of a formatted `.docx` Compliance Matrix (`GET /api/matrix/export/{tender_id}`). |
| **05** | **Legal Pre-flight Audit**<br/>*(6 Rules — Law on Bidding 2023)* | Final pre-submission quality gate auditing 6 statutory rules under **Luật Đấu thầu 2023** (Articles 5, 6, 14, 44, 50). Automatically blocks submission (`CHẶN NỘP / FAILED`) on fatal disqualifiers and records immutable `JSONB` trails in PostgreSQL `audit_logs`. |

---

## 🏗️ System Architecture | Kiến trúc Hệ thống Sovereign AI

All document parsing, vector retrieval, legal rule auditing, and AI reasoning execute strictly inside the **VNPT Cloud / On-Premise Sovereign Boundary** with zero external data egress:

```mermaid
flowchart LR
    User["User Browser (Procurement Specialist / Judge)"]

    subgraph Sovereign["VNPT Cloud / On-Premise Sovereign Boundary (Decree 13/2023/ND-CP)"]
        direction LR

        Frontend["Nginx + React 19 / Vite / Tailwind UI (Port 3000)"]
        Backend["FastAPI Backend + pdfplumber + python-docx (Port 8000)"]

        subgraph Storage["Sovereign Data & State Layer"]
            direction TB
            Postgres[("PostgreSQL 16 + pgvector (1536d Vectors & Audit Logs)")]
            Redis[("Redis 7.2 Job Queue (Async State & HSMT Cache)")]
        end

        subgraph VNPT_AI["VNPT Sovereign AI Engine"]
            direction TB
            OCR["VNPT SmartReader OCR (Vietnamese Document OCR)"]
            LLM["VNPT Sovereign LLM + Embedding (1536d & Bid Reasoning)"]
        end

        Frontend -- "Reverse Proxy (/api/* & /health)" --> Backend
        Backend -- "Store Chunks, 1536d Vectors & JSONB Audits" --> Postgres
        Backend -- "Track Job Status & Cache Analysis" --> Redis
        Backend -- "Digitize Scanned HSMT PDFs" --> OCR
        Backend -- "Semantic Embedding & Go/No-Go Reasoning" --> LLM
    end

    User -- "HTTPS / SPA (:3000)" --> Frontend
```

---

## 📂 Project Structure | Cấu trúc Mã nguồn

```text
vietbid-sovereign-ai/
├── .env.example                     # Safe environment variable template (no real secrets)
├── .gitignore                       # Excludes .env, node_modules, dist, __pycache__, temp exports
├── docker-compose.yml               # Full 4-service stack: postgres, redis, backend, frontend
├── LICENSE                          # MIT Open-Source License
├── README.md                        # Project documentation & Sovereign AI architecture
├── docs/
│   └── demo_script.md               # 3-minute live pitch & demo walkthrough for judges
├── db/
│   └── init.sql                     # Enables pgvector & creates tenders, tender_chunks, audit_logs
├── data/
│   ├── company_profiles/            # Synthetic Vietnamese contractor profiles for demo
│   │   ├── profile_valid.json       # Valid profile (Sao Viet Digital Infrastructure JSC)
│   │   └── profile_seeded_errors.json # Error-seeded profile (Dong Do Systems Integration Co., Ltd.)
│   ├── sample_hsmt/.gitkeep         # Runtime upload directory (ignored in Git)
│   └── exports/.gitkeep             # Runtime generated .docx reports directory (ignored in Git)
├── backend/                         # FastAPI Backend Service (Port 8000)
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py                  # FastAPI entrypoint & CORS configuration
│       ├── api/routes.py            # REST endpoints (/health, /api/upload-hsmt, /api/analyze, etc.)
│       ├── core/                    # Settings, PostgreSQL pgvector & Redis clients
│       ├── models/schemas.py        # Strict Pydantic v2 request/response contracts
│       └── services/                # hsmt_parser, vnpt_client, scorer, matrix_builder, preflight_audit, docx_exporter
└── frontend/                        # React 19 + Vite + Tailwind CSS v4 + Nginx UI (Port 3000)
    ├── Dockerfile                   # Multi-stage build (node:20-alpine -> nginx:alpine)
    ├── nginx.conf                   # SPA fallback + 50MB reverse proxy to backend:8000
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── components/vietbid/      # auth.tsx, context.tsx, shell.tsx, shared.tsx
        ├── lib/                     # api.ts (FastAPI client), procurement.ts, report.ts
        ├── routes/                  # login.tsx, index.tsx, upload.tsx, analysis.tsx, compliance.tsx, preflight.tsx
        └── test/                    # Vitest routing & procurement rule verification suites
```

---

## 🚀 Quick Start | Hướng dẫn Khởi chạy Nhanh

The platform ships with **`USE_MOCK_LLM=true`** enabled by default in `.env.example`, allowing judges and reviewers to run the complete 4-container Sovereign AI stack **100% offline out-of-the-box** without external API keys.

### 1. Configure Environment Variables
```bash
# Linux / macOS / Git Bash
cp .env.example .env
```
```powershell
# Windows PowerShell / CMD
copy .env.example .env
```

### 2. Build & Launch All 4 Containers
```bash
docker compose up --build -d
```

### 3. Open the Application
| Service | Local URL | Description |
| :--- | :--- | :--- |
| **Web Application (Nginx + React UI)** | **http://localhost:3000** | Opens `/login` — click **`🚀 Trải nghiệm nhanh (Tài khoản Demo)`** for 1-click access |
| **Backend OpenAPI / Swagger UI** | **http://localhost:8000/docs** | Interactive FastAPI documentation & schema explorer |
| **System Healthcheck** | **http://localhost:3000/health** | Verifies FastAPI, PostgreSQL `pgvector`, Redis, and Sovereign Mode |

---

## 🧪 Demo Scenarios & API Reference | Kịch bản Thử nghiệm & API

### Seeded Contractor Profiles (Switchable Live in Sidebar)
- **`Sao Việt` (`profile_valid.json`):** Full compliance contractor — scores **`96–99/100` (`NÊN THAM GIA`)** and **PASSES** all 6 Pre-flight Audit rules.
- **`Đông Đô` (`profile_seeded_errors.json`):** Intentionally seeded with **3 fatal Vietnamese bidding errors** — triggers **`CHẶN NỘP (FAILED)`** in Pre-flight Audit by catching:
  1. *Hết hạn bảo lãnh dự thầu* (Expired bank bid guarantee prior to bid closing date).
  2. *Thiếu chứng chỉ Kỹ sư trưởng* (Missing mandatory `CISSP` / `CKS` certificate for Chief Engineer).
  3. *Sai lệch Mã số thuế* (Tax ID mismatch between Bid Form `0106654321` and Business Registration `0106654399`).

### Core REST API Endpoints
| Method | Endpoint | Purpose |
| :---: | :--- | :--- |
| `GET` | `/health` | Returns service health, `pgvector` & `Redis` connectivity, and Sovereign AI mode |
| `GET` | `/api/profiles` | Lists available contractor capability profiles from `data/company_profiles/` |
| `POST` | `/api/upload-hsmt` | Extracts Vietnamese PDF/DOCX text & tables via `pdfplumber`, chunks into `pgvector`, updates Redis |
| `POST` | `/api/analyze` | Executes Go/No-Go scoring (`0–100`), risk alert extraction, and 8-row Compliance Matrix mapping |
| `GET` | `/api/matrix/export/{tender_id}` | Generates and downloads formatted A4 Landscape `.docx` Compliance Matrix via `python-docx` |
| `POST` | `/api/audit` | Runs 6-rule Legal Pre-flight Audit (2023 Law on Bidding) and records `JSONB` log in `audit_logs` |
| `GET` | `/api/tenders/{tender_id}/job` | Queries asynchronous document extraction status from Redis |

> **Switching to Live VNPT Sovereign AI Endpoints:** Set `USE_MOCK_LLM=false` and populate `VNPT_API_KEY`, `VNPT_TOKEN_ID`, `VNPT_TOKEN_KEY`, `VNPT_OCR_ENDPOINT`, and `VNPT_LLM_ENDPOINT` in `.env`, then run `docker compose up --build -d backend`.

---

## 🔒 Security & Testing | Bảo mật & Kiểm thử Tự động

### Security Controls Implemented
- **Strict File Upload Hardening (`/api/upload-hsmt`):** Enforces `.pdf` / `.docx` extension allowlist, binary **magic-byte verification** (`%PDF-` for PDF; `PK\x03\x04` + `word/document.xml` structure check for DOCX → HTTP `400` on spoofed files), hard **25 MB** upload limit (`HTTP 413`), and **UUID + `Path(filename).name`** filename sanitization to prevent path traversal.
- **Explicit CORS Allowlist & Error Hygiene:** Wildcard `*` CORS is disabled in favor of environment-driven `ALLOWED_ORIGINS` (default `http://localhost:3000,http://localhost:5173`). Global FastAPI exception handlers return structured JSON payloads without exposing Python stack traces.
- **Nginx & Frontend Resilience:** `frontend/nginx.conf` enforces `server_tokens off;`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin`. The React app is wrapped in `AppErrorBoundary` (Vietnamese recovery UI) with 30-second API timeouts and double-submit locks.
- **Decree 13/2023/ND-CP Sovereignty:** All parsing, vector storage, and auditing remain inside VNPT Cloud / On-Premise containers with zero external data egress.

### Running Automated Tests
```bash
# Backend API & Security Suite (inside Docker container)
docker compose exec backend pytest -v

# Backend API & Security Suite (local Python environment)
cd backend && pytest -v

# Frontend TypeScript, Vitest & Production Build
cd frontend && npx tsc --noEmit && npm test && npm run build
```

---

## 🛡️ Data Privacy & Open-Source Compliance | Bảo mật Dữ liệu & Bản quyền

### Regulatory & Clean-Data Guarantee
- **Decree 13/2023/ND-CP & Law on Bidding 22/2023/QH15 Alignment:** Engineered for on-premise or **VNPT Sovereign Cloud** deployment so confidential tender documents, financial audits, and bid prices never leave enterprise-controlled Vietnamese infrastructure.
- **100% Synthetic Non-Sensitive Seed Data:** All company names, tax codes, bank guarantee numbers, contract codes, and personnel records in `data/company_profiles/` and frontend presets are **100% synthetic demonstration datasets**. The repository contains **zero** real citizen ID numbers (CCCD), **zero** private phone numbers, and **zero** hardcoded API keys or secrets.

### Open-Source Software & License Compliance
This project is released under the **[MIT License](./LICENSE)** and integrates strictly permissive/compliant open-source components:

| Component | License | Role in Stack |
| :--- | :---: | :--- |
| **VietBid Sovereign AI Source Code** | `MIT` | Full-stack application code, parsers, audit rules & UI |
| **FastAPI, Pydantic, SQLAlchemy, Uvicorn** | `MIT` | Python REST API framework, validation & ORM |
| **`pdfplumber` & `python-docx`** | `MIT` | Real Vietnamese PDF/table extraction & `.docx` report generation |
| **React 19, Vite, TanStack Router, Tailwind CSS** | `MIT` | Frontend SPA architecture, routing & styling |
| **Radix UI & Lucide Icons** | `MIT` / `ISC` | Accessible enterprise UI primitives & iconography |
| **PostgreSQL 16 & `pgvector`** | `PostgreSQL License` | Relational store & 1536-dimensional vector similarity engine |
| **Redis 7.2 Alpine** | `BSD-3-Clause` | In-memory job state & parsed HSMT cache (`<= 7.2` open-source release) |
| **Nginx Alpine** | `BSD-2-Clause` | Static SPA web server & `/api/` reverse proxy |

---

<div align="center">
  <b>VietBid Sovereign AI</b> — Built for <b>VNPT AI Hackathon: Sovereign Intelligence, NOW!</b><br/>
  <i>Dữ liệu Việt Nam • Trí tuệ Việt Nam • Chủ quyền Số cho Doanh nghiệp Việt</i>
</div>
