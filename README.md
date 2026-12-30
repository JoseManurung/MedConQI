<div align="center">

  <!-- Institutional & Program Banner Header -->
  <img src="Affiliation/undip-fsm-banner.png" alt="UNDIP FSM Banner" height="60" />
  &nbsp;&nbsp;
  <img src="Affiliation/biotechnology-banner.jpeg" alt="Biotechnology Banner" height="60" />

# MedConQI: Medical Connect Queue Intelligence 
**Author:** Yosia Jose Rasdiva Manurung  
**Affiliation:** Biotechnology Study Program, Department of Biology, Faculty of Science and Mathematics, Diponegoro University, Semarang, Indonesia

<!-- Badge Section -->
[![Languages](https://img.shields.io/badge/Languages-JavaScript%2090.4%25%20%26%20Python%208.6%25-blue?logo=github)](https://github.com/JoseManurung/MedConQI/search?l=javascript)
[![Stack](https://img.shields.io/badge/Stack-MERN%20%2B%20FastAPI-0ea5e9?logo=react&logoColor=white)](#1-project-overview)
[![Node](https://img.shields.io/badge/Node.js-20.x-339933?logo=node.js&logoColor=white)](Backend/package.json)
[![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)](ML-Service/requirements.txt)
[![Database](https://img.shields.io/badge/Database-MongoDB-47A248?logo=mongodb&logoColor=white)](docker-compose.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?logo=github&logoColor=black)](LICENSE)
[![Release](https://img.shields.io/badge/Release-v1.0.0-red?logo=github&logoColor=white)](https://github.com/JoseManurung/MedConQI/releases/tag/v1.0.0)
[![DOI](https://img.shields.io/badge/DOI-10.5281%2Fzenodo.25670883-brightgreen?logo=zenodo&logoColor=white)](https://doi.org/10.5281/zenodo.25670883)

<!-- Badge Section -->
[![Duration](https://img.shields.io/badge/Duration-Dec%2008%20--%20Dec%2025,%202026-brown?style=flat&logo=googlecalendar&logoColor=pink)](https://github.com/JoseManurung/MedConQI)
[![Last Update](https://img.shields.io/badge/Last%20Update-Dec%2030,%202026-orange?style=flat&logo=clockify&logoColor=yellow)](https://github.com/JoseManurung/MedConQI)
[![Last Commit](https://img.shields.io/github/last-commit/JoseManurung/MedConQI?logo=github&logoColor=black&color=purple)](https://github.com/JoseManurung/MedConQI/commits/main)

</div>

---

## Repository Structure

```text
MedConQI/
├── .devcontainer/      # GitHub Codespaces configuration (Node.js 20 & Python 3.11)
├── Affiliation/        # Institutional branding banners
├── Backend/            # Node.js + Express API Gateway, Mongoose, JWT, Multer & Audit Logs
├── Frontend/           # React (Vite) + Bootstrap 5 + Material UI + EN/ID i18n + Dark/Light Mode
├── ML-Service/         # Python FastAPI: cNLP-to-FHIR R4, Red-Flag Triage & XGBoost/SHAP
├── .gitignore          # Excludes .env, node_modules, venv, and sensitive local artifacts
├── CITATION.cff        # Academic citation metadata for the repository and DOI
├── CONTRIBUTING.md     # Contribution workflow, coding standards & PR guidelines
├── LICENSE             # MIT open-source licensing agreement
├── README.md           # Project documentation and execution guide
└── docker-compose.yml  # Containerized stack (MongoDB, ML-Service, Backend, Frontend/Nginx)
```

---

## 1. Project Overview
**MedConQI** is a web-based doctor booking application built as a decoupled hybrid full-stack healthcare platform. It combines a **MERN stack** (`Frontend/` + `Backend/`) with a **Python FastAPI clinical informatics microservice** (`ML-Service/`). On the clinical side, it converts unstructured patient complaints and uploaded documents into **HL7 FHIR R4 Bundles**, enforces deterministic **Red-Flag emergency triage**, and assigns dynamic consultation slot durations (`15`, `25`, or `30` mins). It also adds **SHAP-explainable No-Show risk prediction**, a real-time **doctor rating & review system** (zero tipping, zero in-app payments), and **UU PDP No. 27/2022** data-access audit logs.

---

## 2. Problem Statement & Research Objectives
Outpatient clinics frequently face unstructured intake narratives, unpredictable no-show rates, and disconnected handoffs between clinical triage and scheduling.

### Core Objectives
1. **Standardized Clinical Intake:** Structure free-text complaints and clinical uploads into machine-readable HL7 FHIR R4 representations.
2. **Safety-First Triage:** Surface Red-Flag emergency indicators deterministically prior to routine slot assignment.
3. **Queue & No-Show Intelligence:** Pair dynamic consultation durations with explainable No-Show risk scoring (SHAP).
4. **Trust & Accountability:** Deliver transparent, non-monetary specialist ratings alongside RBAC and audit trails.

---

## 3. Architecture & Workflow

### 3.1. System Components & Capabilities
- **Document Ingestion (`ML-Service/`):** Accepts files up to `10MB` (`PDF`, `TXT`, `DOC`, `DOCX`, `PNG`, `JPG`, `JPEG`); automatically extracts `.pdf` (`pypdf`) and `.txt` (UTF-8), while storing scanned images and Office files behind RBAC endpoints for future OCR/parser upgrades.
- **Avatars & Media:** Supports `PNG`, `JPG`, `JPEG`, `WEBP` (max `5MB`) under `/uploads/avatars/` with gender-aware SVG fallbacks (`Male`, `Female`, `Other`) and masked reviewer names (e.g., `B*** S******`).
- **Ratings Policy:** Consultation fees are settled strictly in person at the clinic; seeded specialists start at `0.0 (0)` with 1–5 star filters and improvement/compliment chips.

### 3.2. End-to-End Flow
```mermaid
flowchart LR
    P["Patient / Doctor / Admin<br/>(Frontend :5173)"] <-->|"REST / JSON"| B["API Gateway & RBAC<br/>(Backend :8000)"]
    B <-->|"FHIR, Triage & SHAP"| M["ML-Service<br/>(:8001)"]
    B <-->|"Mongoose CRUD"| D[("MongoDB<br/>(Host / Atlas / Docker)")]
    B -->|"Write Audit & Files"| A["Audit Logs & Uploads<br/>(UU PDP No. 27/2022)"]
```

---

## 4. Quickstart & Local Setup (Recommended)

> **Want a one-command setup?** Skip to **Section 5 (Docker Compose)** to run all services with `docker compose up --build -d`.

### Prerequisites
- Node.js (v20+ recommended)
- Python 3.11+
- MongoDB (local host, MongoDB Atlas, or Docker)

### 1. Clone & Configure Environment

**macOS / Linux / Git Bash:**
```bash
git clone [https://github.com/JoseManurung/MedConQI.git](https://github.com/JoseManurung/MedConQI.git) medconqi
cd medconqi

# Copy environment templates (never commit .env files)
cp Backend/.env.example Backend/.env
cp Frontend/.env.example Frontend/.env
cp ML-Service/.env.example ML-Service/.env
```

**Windows PowerShell:**
```powershell
git clone [https://github.com/JoseManurung/MedConQI.git](https://github.com/JoseManurung/MedConQI.git) medconqi
cd medconqi

# Copy environment templates (never commit .env files)
Copy-Item ML-Service\.env.example ML-Service\.env
Copy-Item Backend\.env.example Backend\.env
Copy-Item Frontend\.env.example Frontend\.env
```

### 2. Install Dependencies

- **ML-Service (Python virtual environment)**
  ```powershell
  cd ML-Service
  python -m venv .venv
  .\.venv\Scripts\python.exe -m pip install -r requirements.txt
  cd ..
  ```
  *(On macOS/Linux, use `python3 -m venv .venv` and `./.venv/bin/python -m pip install -r requirements.txt`. On Windows, if `python` is not recognized, use `py -3 -m venv .venv`.)*

- **Backend**
  ```powershell
  cd Backend
  npm ci
  cd ..
  ```

- **Frontend**
  ```powershell
  cd Frontend
  npm ci
  cd ..
  ```

### 3. Run All 3 Services (3 Separate Terminals)

1. **ML-Service (`:8001`)**
   ```powershell
   cd ML-Service
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
   ```
   *(On macOS/Linux, use `./.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload`.)*

2. **Backend (`:8000`) — Seed Only on Empty/Fresh DB**
   ```powershell
   cd Backend
   npm run seed   # Idempotent demo seed (3 patients, 30 specialists, sample appointments)
   npm start
   ```

3. **Frontend (`:5173`)**
   ```powershell
   cd Frontend
   npm run dev
   ```

> **Data Safety Note:** Do not run `npm run seed` against an existing database with important test records unless you have verified the script will not overwrite them.

### 4. Local Endpoints
- **ML-Service Docs:** `http://localhost:8001/docs` (`/health`)
- **Backend Health:** `http://localhost:8000/api/health`
- **Frontend:** `http://localhost:5173`

---

## 5. Docker Compose & GitHub Codespaces (Optional)

Docker volumes (`mongo_data`, `backend_uploads`) are isolated from your host database—ideal for clean, repeatable demos.

```bash
export JWT_KEY="replace_with_a_strong_random_secret"
docker compose up --build -d
docker compose exec backend npm run seed
```

- **Endpoints:** Frontend `http://localhost:5173` · Backend Health `http://localhost:8000/api/health` · ML-Service `http://localhost:8001/docs` (`/health`).
- **AVX Compatibility Note:** MongoDB 5.0+ (including `mongo:7`) requires CPU AVX support. On non-AVX hosts/VMs, `docker-compose.yml` uses `mongo:4.4` as a **local demo workaround only** (MongoDB 4.4 is end-of-life; use a supported MongoDB deployment or Atlas for production).
- **Stop safely (keep data):** `docker compose down` *(add `-v` only to wipe volumes)*.
- **Codespaces:** Open **Code → Codespaces → Create codespace on main**; `.devcontainer/devcontainer.json` provisions Node.js 20, Python 3.11, and port forwarding (`5173`, `8000`, `8001`, `27017`).

---

## 6. System Highlights & Release Hygiene
- **Verified Flows:** Health endpoints (`/api/health`, `/health`), role-based login, appointment triage/booking, rating modals, and isolated Docker startup.
- **Self-Hosting & TLS Note:** This repository does not host a public live deployment. If someone self-hosts it behind a reverse proxy (Nginx, Caddy, or Cloudflare), terminate TLS at the proxy, set `FRONTEND_URL` to their own origin, configure `VITE_API_URL` as needed, and back `Backend/uploads/` with persistent or object storage.
- **Pre-Push Checklist:** Verify `git status` excludes `.env`, `node_modules/`, `venv/`, credentials, and sample/test dumps.

---

## 7. Conclusion
This architecture shows that structured clinical intake and predictive queueing can work alongside strong data governance and portable deployment. Building on that foundation, MedConQI connects unstructured patient narratives with outpatient scheduling while keeping **UU PDP No. 27/2022** guardrails intact as a practical baseline. Ultimately, I hope this repository draws attention and serves as a helpful reference for advancing doctor-booking applications and healthcare service delivery.

---

## 8. References
> HL7 International. (2019). HL7 FHIR Release 4 (v4.0.1). https://hl7.org/fhir/R4/.

> Government of the Republic of Indonesia. (2022). Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi [Law of the Republic of Indonesia Number 27 of 2022 on Personal Data Protection]. State Gazette of the Republic of Indonesia 2022, No. 196. https://peraturan.go.id/id/uu-no-27-tahun-2022.

---

## Citation
If you reference this architecture or codebase in academic or technical work, please cite the corresponding repository release:

> Manurung, Y. J. R. (2026). MedConQI: Medical Connect Queue Intelligence (Version v1.0.0) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25670883.

---

© 2026 Yosia Jose Rasdiva Manurung. All Rights Reserved.
