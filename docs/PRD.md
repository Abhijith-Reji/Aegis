# Aegis — Smart Healthcare Scheduler
## Product Requirements Document (PRD) & Technical Architecture (Phase 1)

**Version:** 2.0 (Clean Rebuild)  
**Status:** Ready for Implementation  
**Target:** Portfolio-grade, production-ready clinic/hospital appointment scheduling SPA.

---

## 1. Product Overview

**Aegis** is a lightweight, scalable, mobile-responsive doctor appointment and token-queue scheduling platform designed for clinics and hospitals. It replaces manual registers with a transaction-safe, movie-ticket-style token booking system, role-based access control (RBAC), and a clean audit trail.

### Core Design Principles
- **Minimal & Clean:** Zero dead files, zero stubs, zero dummy dashboards. Every route must be backed by real APIs.
- **Transactional Safety:** Prevent double-booked tokens under concurrency using database-level row locking and partial unique constraints.
- **Timezone-Safe:** All slot calculations and booking windows strictly adhere to a configurable clinic IANA timezone (default: `Asia/Kolkata`), never host/container local midnight.
- **Container-First:** Single-command startup via Docker Compose (`docker compose up --build`), zero reliance on host-installed databases or OS-specific `.bat` scripts.
- **Electron-Ready Frontend:** Runtime-injectable API configuration so the SPA works identically behind Docker Nginx today and inside an Electron desktop wrapper in Phase 2.

---

## 2. Scope & Feature Requirements (Phase 1)

### 2.1 Roles & Navigation Shell
A unified responsive shell featuring a **Topbar** (user info, role badge, light/dark theme toggle, logout) and a **Role-Based Sidebar**:

| Role | Accessible Routes |
| :--- | :--- |
| **Admin** | Dashboard, Book Appointments, Doctors, Schedules, Patient List, Users (Staff & Doctors), Audit Log, Settings |
| **Staff** | Dashboard, Book Appointments, Patient List, Doctors (read/manage), Schedules (read/manage), Settings (read-only or limited) |
| **Patient** | Dashboard, Book Appointments, My Appointments, Profile (HIS/RIS Demographics), Settings (Theme only) |

### 2.2 Identity & Authentication
- **Email/Password Sign-In:** `POST /api/auth/login` using `bcrypt` password hashing and signed JWTs.
- **Remember Me:** Token persistence toggle (`localStorage` vs `sessionStorage`).
- **Patient Self-Registration:** Dedicated `/register` page backed by `POST /api/auth/register` that creates both the `users` and `patients` records inside a **single database transaction**.
- **Session Verification:** `GET /api/auth/me` to hydrate user context on app startup.
- **RBAC Enforcement:** Strict route guards on the frontend and role-checking middleware on the backend.

### 2.3 Doctor & Schedule Management
- **Doctor Profiles:** Full CRUD (soft-delete/deactivate supported) for doctor name, specialty, qualifications, consultation interval (`interval_minutes`), and max tokens per session.
- **Recurring Schedules:** Day-of-week recurring rules (`MON`–`SUN`), start time, end time, and configurable **break times** (e.g., 13:00–14:00 excluded from slot generation).
- **Holiday / Leave Blocking:** Ability to block specific dates for a doctor or the entire clinic so no slots are generated on those days.

### 2.4 Appointment & Token Queue Engine
- **Dynamic Slot Generation (`GET /api/doctors/:id/slots?date=YYYY-MM-DD`):**
  - Resolves the doctor's active schedule for that day of the week, checks holiday blocks, excludes break times, and computes exact time labels (e.g., `Token 1 • 09:00 AM`, `Token 2 • 09:15 AM`) based on `interval_minutes`.
- **Movie-Ticket-Style Token Grid:**
  - Interactive visual grid showing Available, Selected, Booked (disabled), and Break/Blocked states.
- **Transaction-Safe Booking (`POST /api/appointments`):**
  - Enforces `MAX_ADVANCE_BOOKING_DAYS` against the clinic's configured timezone.
  - Uses `SELECT ... FOR UPDATE` + PostgreSQL partial unique index on active tokens `(doctor_id, appointment_date, token_number) WHERE status IN ('BOOKED', 'CHECKED_IN')` to guarantee zero duplicate tokens.
- **Slots Full Fallback:** When a doctor's slots are full for the selected date, display a clear "Slots Full" alert with **alternative-slot suggestions** (next available dates/slots for that doctor).
- **Appointment Lifecycle:**
  - Patient/Staff/Admin can **Cancel** an appointment (`PUT /api/appointments/:id/cancel`).
  - Staff/Admin can **Check-In** and **Complete** appointments (`PUT /api/appointments/:id/status`).
- **Role-Scoped Views:** Differentiated UI modes for `/book` (booking workflow) vs `/my-appointments` (patient history/upcoming) vs `/appointments` (staff/admin queue management).

### 2.5 Patient Demographics (HIS/RIS Ready)
- Extended patient profile fields (full name, DOB, gender, phone, address, blood group, emergency contact, medical notes).
- Patients can view and update their own profile (`/profile` → `GET/PUT /api/patients/me`).
- Admin/Staff can search, paginate, create, and edit patients (`/patients`).

### 2.6 Live Dashboards (No Dummy Data)
- Backed by a dedicated `GET /api/dashboard/summary` endpoint:
  - **Admin/Staff:** Today's total appointments, checked-in count, waiting queue, active doctors, recent bookings.
  - **Patient:** Next upcoming appointment card, total visits, quick-book CTA.

### 2.7 Settings & Audit Logs
- **Tabbed Settings Page (`/settings`):**
  - *General Tab (Admin only):* `MAX_ADVANCE_BOOKING_DAYS`, Clinic Name, Clinic Timezone.
  - *Theme Tab (All roles):* Light / Dark mode toggle & visual preferences.
- **Transactional Audit Logs (`/audit`):**
  - Admin-only paginated & filterable log viewer (`GET /api/audit-logs`).
  - Records critical events (`LOGIN`, `REGISTER`, `APPOINTMENT_BOOKED`, `APPOINTMENT_CANCELLED`, `USER_STATUS_CHANGED`, `SETTINGS_UPDATED`) **inside the same DB transaction** as the action.
  - **Privacy Rule:** Never log passwords, tokens, or raw sensitive PII in audit payloads or server console logs.

---

## 3. Future Enhancements (Explicitly Out of Phase 1 Scope)
- **Electron Desktop App:** Packaging `client/` as a Windows `.exe` installer.
- **Google OAuth Sign-In:** Social login integration.
- **Notifications:** SMS / Email / WhatsApp appointment reminders.
- **Telemedicine & Billing:** Online payments, video consultations, digital prescriptions.
- **Multi-Clinic & Analytics:** Multi-tenant clinic support, real-time TV waiting-room queue display, advanced analytics.

---

## 4. Technical Stack & Architecture

### 4.1 Frontend (`client/`)
- **Framework:** Angular `21.x` (LTS) + TypeScript `~5.9.x`.
- **UI Library:** PrimeNG `21.x` + `@primeng/themes` (Aura preset) + `primeicons` (avoids PrimeNG v22 commercial license restrictions; remove duplicate `@primeuix/themes`).
- **Modernization Rules:**
  - Use `provideAppInitializer` (replace deprecated `APP_INITIALIZER`).
  - Remove deprecated RxJS `.toPromise()` (use `firstValueFrom`).
  - Runtime config loader (`/assets/config.json`) for `apiBaseUrl` so Docker Nginx and future Electron builds work without rebuilding the bundle.
- **Testing & Formatting:** Vitest + Prettier.

### 4.2 Backend (`server/`)
- **Runtime & Framework:** Node.js `24 LTS`, Express `5.x`, **TypeScript** (strict mode, ESM).
- **Database & Migrations:** PostgreSQL `18` + **Drizzle ORM** (`drizzle-kit` for tracked, versioned SQL migrations — zero manual `.sql` re-runs).
- **Security Baseline:** `helmet`, `cors` (env-configured origins), `express-rate-limit` (strict limits on `/api/auth/*`), `zod` request validation, `bcrypt`, `jsonwebtoken` (fail fast if `JWT_SECRET` is missing).
- **Testing:** Vitest + Supertest for API & concurrency tests.

### 4.3 Docker Architecture (`docker-compose.yml`)
A 3-service containerized topology:
1. **`db` (`postgres:18-alpine`):**
   - Named persistent volume (`aegis_pg_data`).
   - `pg_isready` healthcheck.
   - Configured via `.env` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`).
2. **`server` (`./server/Dockerfile`):**
   - Multi-stage Node 24 Alpine build.
   - Depends on `db` (`condition: service_healthy`).
   - Runs tracked Drizzle migrations automatically on startup (separate from optional seed script).
   - Exposes internal port `3000`, includes `/api/health` healthcheck.
3. **`client` (`./client/Dockerfile`):**
   - Multi-stage build: Node 24 builds Angular production bundle → `nginx:alpine` serves static files.
   - `nginx.conf` handles Angular SPA routing (`try_files $uri $uri/ /index.html;`) and reverse-proxies `/api/*` to `http://server:3000`.
   - Exposes port `8080:80` (configurable).

---

## 5. Target Repository Structure

```text
aegis/
├── client/                     # Angular 21 + PrimeNG 21 SPA
│   ├── src/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .dockerignore
├── server/                     # Node 24 + Express 5 + TypeScript + Drizzle
│   ├── src/
│   │   ├── config/
│   │   ├── db/                 # Schema, migrations, seed
│   │   ├── middleware/         # Auth, RBAC, validation, error handler
│   │   ├── modules/            # auth, doctors, schedules, appointments, patients, users, settings, audit, dashboard
│   │   └── app.ts
│   ├── Dockerfile
│   └── .dockerignore
├── docs/
│   ├── PRD.md                  # This document
│   ├── DEVELOPER_SETUP.md      # Local & Docker setup guide
│   └── OPERATIONS.md           # Run, migrate, seed, reset, and clean commands
├── scripts/                    # Cross-platform shell/node helper scripts (no .bat files)
├── docker-compose.yml          # Production-like full stack
├── docker-compose.dev.yml      # Dev override with hot-reload volumes
├── .env.example                # Documented environment variables
└── README.md                   # Portfolio-ready project overview
```

---

## 6. Revised MVP Milestones

1. **Milestone 1 — Foundation & Docker:** Repo restructure (`client/`, `server/`), Docker Compose + Nginx + Postgres 18, Drizzle schema & tracked migrations, `docs/DEVELOPER_SETUP.md` & `docs/OPERATIONS.md`.
2. **Milestone 2 — Auth, RBAC & Users:** Login, Patient Self-Registration (transactional), JWT middleware, Role guards, Admin User Management UI.
3. **Milestone 3 — Doctors, Schedules & Patients:** Doctor CRUD, recurring weekly schedules + breaks + holidays, HIS/RIS Patient CRUD & Patient Profile page.
4. **Milestone 4 — Token Queue & Booking Engine:** Dynamic time-labeled slots, movie-ticket token grid, transactional booking (`SELECT ... FOR UPDATE`), alternative-slot suggestions, cancel/check-in/complete.
5. **Milestone 5 — Dashboards, Settings, Audit & Polish:** Live role-based dashboards, tabbed Settings page, transactional Audit Log viewer, API tests, and final UI polish.