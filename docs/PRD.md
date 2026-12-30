# Aegis — Smart Healthcare Scheduler
## Product Requirements Document (PRD) & Technical Architecture

**Version:** 2.0  
**Status:** Implemented  
**Target:** Portfolio-grade, production-ready clinic/hospital appointment scheduling SPA.

---

## 1. Product Overview

**Aegis** is a lightweight, scalable, mobile-responsive doctor appointment and token-queue scheduling platform designed for clinics and hospitals. It replaces manual registers with a transaction-safe, movie-ticket-style token booking system, role-based access control (RBAC), and a clean audit trail.

### Core Design Principles
- **Minimal & Clean:** Zero dead files, zero stubs, zero dummy dashboards. Every route is backed by real APIs.
- **Transactional Safety:** Prevents double-booked tokens under concurrency using database-level row locking and partial unique constraints.
- **Timezone-Safe:** All slot calculations and booking windows strictly adhere to a configurable clinic IANA timezone (default: `Asia/Kolkata`), never host/container local midnight.
- **Container-First:** Single-command startup via Docker Compose (`docker compose up --build`), zero reliance on host-installed databases or OS-specific `.bat` scripts.
- **Configurable Frontend:** Runtime-injectable API configuration (`/assets/config.json`) lets deployments change the API origin without rebuilding the Angular bundle.

---

## 2. Scope & Feature Requirements

### 2.1 Roles & Navigation Shell
A unified responsive shell featuring a minimal **Topbar** (sidebar toggle, page title, clinic clock/timezone) and a collapsible **Role-Based Sidebar** with the clinic badge, user profile, role label, light/dark theme toggle, and logout anchored at the bottom:

| Role | Accessible Routes |
| :--- | :--- |
| **Admin** | Dashboard, Book Appointments, Appointments, Doctors, Schedules, Patient List, Users, Audit Log, Settings |
| **Staff** | Dashboard, Book Appointments, Appointments, Patient List, Doctors, Schedules, Settings (Theme) |
| **Patient** | Dashboard, Book Appointments, My Appointments, Profile (HIS/RIS Demographics), Settings (Theme) |

### 2.2 Identity & Authentication
- **Email/Password Sign-In:** `POST /api/auth/login` using `bcrypt` password hashing and signed JWTs.
- **Remember Me:** Token persistence toggle (`localStorage` vs `sessionStorage`).
- **Patient Self-Registration:** Dedicated `/register` page backed by `POST /api/auth/register` that creates both the `users` and `patients` records inside a **single database transaction**.
- **Session Verification:** `GET /api/auth/me` to hydrate user context on app startup.
- **RBAC Enforcement:** Strict route guards on the frontend and role-checking middleware on the backend.

### 2.3 Doctor & Schedule Management
- **Doctor Profiles:** Full CRUD (soft-delete/deactivate supported) for doctor name, specialty, qualifications, room number, consultation fee, consultation interval (`interval_minutes`), and max tokens per session.
- **Recurring Schedules:** Day-of-week recurring rules (`MON`–`SUN`), start time, end time, and configurable **break times** (e.g., 13:00–14:00 excluded from slot generation).
- **Holiday / Leave Blocking:** Ability to block specific dates for a doctor or the entire clinic so no slots are generated on those days.

### 2.4 Appointment & Token Queue Engine
- **Dynamic Slot Generation (`GET /api/doctors/:id/slots?date=YYYY-MM-DD`):**
  - Resolves the doctor's active schedule for that day of the week, checks holiday blocks, excludes break times, and computes exact time labels (e.g., `T-001 • 09:00 AM`, `T-002 • 09:20 AM`) based on `interval_minutes`.
- **Movie-Ticket-Style Token Grid:**
  - Interactive visual grid showing Available, Selected, Booked (disabled), and Break/Blocked states.
- **Transaction-Safe Booking (`POST /api/appointments`):**
  - Enforces `maxAdvanceBookingDays` against the clinic's configured timezone.
  - Uses `SELECT ... FOR UPDATE` on the doctor row plus a PostgreSQL partial unique index on non-cancelled tokens `(doctor_id, appointment_date, token_number) WHERE status <> 'CANCELLED'` to guarantee zero duplicate tokens and prevent completed tokens from being reused.
- **Slots Full Fallback:** When a doctor's slots are full or closed for the selected date, displays a clear alert with **alternative-slot suggestions** (next available dates/clinicians).
- **Appointment Lifecycle:**
  - Patient/Staff/Admin can **Cancel** an appointment (`PUT /api/appointments/:id/cancel`), immediately releasing the token.
  - Staff/Admin can **Check-In** and **Complete** appointments (`PUT /api/appointments/:id/status`).
- **Role-Scoped Views:** Differentiated UI modes for `/book` (booking workflow) vs `/my-appointments` (patient history/upcoming) vs `/appointments` (staff/admin queue management).

### 2.5 Patient Demographics (HIS/RIS Ready)
- Extended patient profile fields (full name, DOB, gender, phone, address, blood group, emergency contact, medical notes).
- Patients can view and update their own profile (`/profile` → `GET/PUT /api/patients/me`).
- Admin/Staff can search, paginate, create, and edit patients (`/patients`).

### 2.6 Live Dashboards (No Dummy Data)
- Backed by a dedicated `GET /api/dashboard/summary` endpoint:
  - **Admin/Staff:** Today's total appointments, checked-in count, waiting queue, active doctors, queue lane, and recent bookings.
  - **Patient:** Next upcoming appointment card, total/upcoming visits, quick-book CTA, and recent visit history.

### 2.7 Settings & Audit Logs
- **Tabbed Settings Page (`/settings`):**
  - *General Tab (Admin only):* `maxAdvanceBookingDays`, Clinic Name, Clinic Timezone, default consultation notice.
  - *Theme Tab (All roles):* Light / Dark / System mode toggle, table row density, reduced motion, and semantic status preview.
- **Transactional Audit Logs (`/audit`):**
  - Admin-only paginated & filterable log viewer (`GET /api/audit-logs`).
  - Records critical events (`LOGIN`, `REGISTER`, `APPOINTMENT_BOOKED`, `APPOINTMENT_CANCELLED`, `APPOINTMENT_STATUS_CHANGED`, `USER_*`, `DOCTOR_*`, `SCHEDULE_UPDATED`, `HOLIDAY_*`, `PATIENT_*`, `SETTINGS_UPDATED`) **inside the same DB transaction** as the action.
  - **Privacy Rule:** Never logs passwords, tokens, or raw sensitive PII in audit payloads or server console logs.

---

## 3. Technical Stack & Architecture

### 3.1 Frontend (`client/`)
- **Framework:** Angular `21.x` + TypeScript `~5.9.x`.
- **UI Library:** PrimeNG `21.x` + `@primeng/themes` (Aura Emerald preset) + `primeicons` (themed `p-select`, `p-datepicker` date/time pickers, and `p-dialog`).
- **Modern Angular Patterns:**
  - Uses `provideAppInitializer` and `firstValueFrom`.
  - Runtime config loader (`/assets/config.json`) for `apiBaseUrl` so deployments can swap API origins without rebuilding.
- **Testing & Formatting:** Vitest + Prettier.

### 3.2 Backend (`server/`)
- **Runtime & Framework:** Node.js `24 LTS`, Express `5.x`, **TypeScript** (strict mode, ESM).
- **Database & Migrations:** PostgreSQL `18` + **Drizzle ORM** (`drizzle-kit` tracked, versioned SQL migrations).
- **Security Baseline:** `helmet`, `cors` (env-configured origins), `express-rate-limit` (strict limits on `/api/auth/*`), `zod` request validation, `bcrypt`, `jsonwebtoken` (fail fast if `JWT_SECRET` is missing).
- **Testing:** Vitest (Supertest installed for API & concurrency integration tests).

### 3.3 Docker Architecture (`docker-compose.yml`)
A 3-service containerized topology:
1. **`db` (`postgres:18-alpine`):**
   - Named persistent volume (`aegis_pg_data`, mounted at `/var/lib/postgresql`).
   - `pg_isready` healthcheck.
   - Configured via `.env` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`).
2. **`server` (`./server/Dockerfile`):**
   - Multi-stage Node 24 Alpine build.
   - Depends on `db` (`condition: service_healthy`).
   - Runs tracked Drizzle migrations automatically on startup (separate from optional seed script).
   - Exposes internal port `3000`, includes `/api/health` healthcheck.
3. **`client` (`./client/Dockerfile`):**
   - Multi-stage build: Node 24 builds Angular production bundle → `nginx:1.27-alpine` serves static files.
   - `nginx.conf` handles Angular SPA routing (`try_files $uri $uri/ /index.html;`) and reverse-proxies `/api/*` to `http://server:3000`.
   - Exposes port `8080:80` (configurable).

---

## 4. Repository Structure

```text
Aegis/
├── client/                     # Angular 21 + PrimeNG 21 SPA
│   ├── public/assets/          # Brand SVG identity & runtime config.json
│   ├── src/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .dockerignore
├── server/                     # Node 24 + Express 5 + TypeScript + Drizzle
│   ├── drizzle/                # Tracked SQL migrations & snapshots
│   ├── src/
│   │   ├── config/
│   │   ├── db/                 # Schema, migrations, reset, seed
│   │   ├── middleware/         # Auth, RBAC, validation, rate limit, error handler
│   │   ├── modules/            # auth, doctors, schedules, appointments, patients, users, settings, audit, dashboard
│   │   ├── utils/              # Timezone math, errors, audit sanitizer
│   │   └── app.ts
│   ├── Dockerfile
│   └── .dockerignore
├── docs/
│   ├── PRD.md                  # This document
│   ├── DEVELOPER_SETUP.md      # Local & Docker setup guide
│   ├── OPERATIONS.md           # Run, migrate, seed, reset, and clean commands
│   └── screenshots/            # Curated UI screenshots for README.md
├── scripts/                    # Cross-platform Node helper scripts (.mjs)
├── docker-compose.yml          # Containerized full stack
├── docker-compose.dev.yml      # Dev override with hot-reload volumes
├── .env.example                # Documented environment variables
├── LICENSE                     # MIT License
└── README.md                   # Project overview
```

---

## 5. Future Enhancements

- **API & Concurrency Test Suite:** Reusable Vitest + Supertest integration tests covering auth, RBAC, double-booking race conditions, cancellation release, and audit sanitization.
- **Notifications & Password Reset:** Automated SMS / Email / WhatsApp appointment reminders and self-service password reset.
- **Optional OAuth Sign-In:** Social login (e.g., Google OAuth) alongside email/password auth.
- **Waiting-Room Display & Analytics:** Real-time TV queue display and clinic utilization analytics.
- **Telemedicine, Billing & Multi-Clinic:** Online payments, video consultations, digital prescriptions, and multi-tenant clinic support.
