<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/assets/aegis-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="client/public/assets/aegis-logo-light.svg" />
    <img alt="Aegis — Smart Healthcare Scheduler" src="client/public/assets/aegis-logo-light.svg" width="220" />
  </picture>
</p>

<p align="center">
  <strong>A containerized, concurrency-safe clinic appointment and token-queue scheduling platform.</strong>
</p>

<p align="center">
  <a href="https://github.com/Abhijith-Reji/Aegis/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/Abhijith-Reji/Aegis/actions/workflows/ci.yml/badge.svg" />
  </a>
  <img alt="Angular 21" src="https://img.shields.io/badge/Angular-21-dd0031?logo=angular&logoColor=white" />
  <img alt="PrimeNG 21" src="https://img.shields.io/badge/PrimeNG-21_Aura-10b981" />
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white" />
  <img alt="Express 5" src="https://img.shields.io/badge/Express-5-111827?logo=express&logoColor=white" />
  <img alt="PostgreSQL 18" src="https://img.shields.io/badge/PostgreSQL-18-4169e1?logo=postgresql&logoColor=white" />
  <img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ed?logo=docker&logoColor=white" />
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-059669" />
</p>

---

## Overview

**Aegis** is a full-stack healthcare scheduling platform built for outpatient clinics and diagnostic centers. It pairs a clinical **Light / Dark** interface with a transaction-safe token engine that prevents double bookings under concurrent requests, enforces strict role-based access control, and records a sanitized audit trail.

Every dashboard KPI, token grid, queue lane, schedule rule, and audit log is backed directly by PostgreSQL through tracked Drizzle ORM migrations and an explicit, idempotent seed script—with zero mock data inside the UI.

## Screenshots

*Captured from the running app at `1280×800` using local seeded demo data (`node scripts/db-seed.mjs`).*

| Admin Dashboard (Dark) | Admin Dashboard (Light) |
| :---: | :---: |
| ![Admin Dashboard in Dark mode](docs/screenshots/dashboard-dark.png) | ![Admin Dashboard in Light mode](docs/screenshots/dashboard-light.png) |
| **Token Booking Grid (`/book`)** | **Appointments Queue (`/appointments`)** |
| ![Movie-ticket-style token booking grid](docs/screenshots/booking-tokens.png) | ![Filterable clinic token queue and bookings table](docs/screenshots/appointments.png) |
| **Weekly Schedules & Holidays (`/schedules`)** | **Patient Portal Dashboard** |
| ![Weekly recurring schedule manager](docs/screenshots/schedules.png) | ![Patient portal upcoming token and visit history](docs/screenshots/patient-portal.png) |

## Key Features

- **Role-Based Authentication & Patient Self-Registration**
  - JWT authentication with `bcrypt` hashing, fail-fast secret validation, and a `Remember Me` storage toggle (`localStorage` vs `sessionStorage`).
  - Transactional patient self-registration (`POST /api/auth/register`) that creates linked user and patient demographic records atomically.
  - Three roles enforced on both Express middleware and Angular route guards: `admin`, `staff`, and `patient`.
- **Movie-Ticket-Style Token Booking (`/book`)**
  - Dynamic, clinic-timezone-safe (`Asia/Kolkata` default) slot generation grouped into Morning and Afternoon sessions.
  - Displays break-window dividers, disabled booked slots, holiday/leave blocks, and a **"Slots Full"** banner with alternative date and clinician suggestions.
- **Concurrency-Safe Queue Engine**
  - Prevents race-condition double bookings using PostgreSQL row-level locking (`SELECT ... FOR UPDATE` on the doctor record inside a transaction) plus a partial unique index on non-cancelled tokens (`WHERE status <> 'CANCELLED'`).
  - Supports **Check-In**, **Complete**, and **Cancel** transitions; cancelled tokens immediately re-open for booking.
- **Doctor, Schedule & Holiday Management**
  - Full doctor CRUD with specialty, qualifications, room number, consultation fee, slot interval, and max token caps (`/doctors`).
  - Recurring `MON`–`SUN` schedules with break windows plus clinic-wide and doctor-specific holiday blocking (`/schedules`).
- **HIS/RIS Patient Portal**
  - Searchable patient demographics directory for Admin/Staff (`/patients`).
  - Self-service patient profile (`/profile`) and upcoming/past visit history (`/my-appointments`).
- **Cohesive Light & Dark Design System**
  - Unified neutral charcoal-zinc dark theme and crisp slate light theme with clinical emerald accents across every view.
  - Custom-themed PrimeNG 21 `p-select` dropdowns (with inline search filtering on high-cardinality lists) and `p-datepicker` date/time pickers matching the active theme.
  - Collapsible role-based sidebar with clinic timezone info, account badge, theme toggle, and logout anchored at the bottom.
- **Live Dashboards, Settings & Sanitized Audit Trail**
  - Role-scoped live KPIs and today's queue lane powered by `GET /api/dashboard/summary`.
  - Tabbed Settings page with **General** clinic configuration (admin) and **Theme** preferences (Light / Dark / System, table row density, reduced motion).
  - Transactional audit log viewer (`/audit`) that strips passwords, tokens, and raw PII before persisting events.
- **Container-First Deployment**
  - 3-service Docker Compose stack (`postgres:18-alpine`, `node:24-alpine`, `nginx:1.27-alpine`) with healthchecks, automatic migrations on startup, and runtime `/assets/config.json` API loading so deployments can change API endpoints without rebuilding the Angular bundle.

## Architecture

```mermaid
flowchart LR
  Browser["Browser (Angular 21 SPA)"] -->|"HTTP :8080 (prod) / :4200 (dev)"| Nginx["Nginx / Dev Proxy"]
  Nginx -->|"Static SPA fallback"| Browser
  Nginx -->|"/api reverse proxy"| Api["Node 24 + Express 5 API (:3000)"]
  Api -->|"Drizzle ORM + transactions"| Db[("PostgreSQL 18 (:5432)")]
```

| Layer | Technology |
| --- | --- |
| Frontend | Angular 21, PrimeNG 21 (Aura Emerald preset), PrimeIcons, RxJS, TypeScript 5.9 |
| Backend | Node.js 24, Express 5, TypeScript 5.9, Zod 4, Helmet 8, `express-rate-limit` 8, `bcrypt`, `jsonwebtoken` |
| Database | PostgreSQL 18, Drizzle ORM 0.45, `drizzle-kit` tracked migrations |
| Testing | Vitest 4 (frontend & backend unit tests; Supertest installed for API integration testing) |
| Delivery | Docker Compose, multi-stage Dockerfiles, Nginx 1.27 alpine reverse proxy |

## Engineering & Security Highlights

- **Zero Double-Bookings Under Race Conditions:** Token reservations lock the target doctor row (`FOR UPDATE`) inside a database transaction and rely on a partial unique index as a hard database guarantee.
- **Clinic-Timezone-Safe Date Math:** Slot generation, advance-booking windows, and calendar pickers operate strictly in the clinic's configured IANA timezone rather than container or host local midnight.
- **Privacy-First Logging:** Structured console logs and transactional audit entries automatically redact passwords, tokens, authorization headers, emails, phone numbers, DOBs, and medical notes.
- **Strict Input & Config Validation:** Every API request is validated with Zod schemas; production startup fails fast if `JWT_SECRET` is missing or shorter than 32 characters.

## API Overview

| Base Route | Description |
| --- | --- |
| `GET /api/health` | Liveness and PostgreSQL connectivity check |
| `/api/auth` | Login, transactional patient registration, and session hydration (`/me`) |
| `/api/dashboard` | Live role-scoped KPI summary, queue lane, and recent bookings |
| `/api/doctors` | Doctor CRUD and dynamic date slot generation (`/:id/slots`) |
| `/api/schedules` | Weekly recurring `MON`–`SUN` rules and clinic/doctor holiday blocks |
| `/api/appointments` | Concurrency-safe booking, listing, status updates, and cancellation |
| `/api/patients` | Staff/Admin patient directory CRUD and patient self-service `/me` profile |
| `/api/users` | Admin user account management and activation toggles |
| `/api/settings` | Clinic configuration (name, IANA timezone, booking window, notice) |
| `/api/audit-logs` | Admin paginated and filterable sanitized audit trail |

## Quick Start

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose v2)
- Node.js 22+ (for cross-platform helper scripts in `scripts/`)

### 1. Configure Environment

```bash
cp .env.example .env
```

Generate a strong `JWT_SECRET` (required in production, minimum 32 characters) and set `POSTGRES_PASSWORD` in `.env`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 2. Start the Stack (Containerized Mode)

```bash
docker compose up --build -d
node scripts/db-seed.mjs
```

Open **`http://localhost:8080`**. Migrations run automatically when the server container starts. Seeding is strictly manual and idempotent.

### 3. Hot-Reload Development Mode

```bash
node scripts/dev.mjs
node scripts/db-seed.mjs
```

Dev ports: Client **`http://localhost:4200`**, API **`http://localhost:3000`**, PostgreSQL **`localhost:5432`**.

> On Windows Docker Desktop, host bind-mount edits may require restarting the container or enabling polling for `ng serve` / `tsx watch` to pick up changes.

### Default Seed Accounts (Local Demo Only)

Created only when you run `node scripts/db-seed.mjs` using the values from `.env` (defaults from `.env.example` shown below — **always replace these in any shared or deployed environment**):

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@aegis.local` | `ChangeMe@Admin123` |
| Staff | `staff@aegis.local` | `ChangeMe@Staff123` |
| Patient | `patient@aegis.local` | `ChangeMe@Patient123` |

## Helper Scripts

All scripts are cross-platform Node `.mjs` utilities that work on Windows, macOS, and Linux:

| Command | Purpose |
| --- | --- |
| `node scripts/dev.mjs` | Start Docker Compose in hot-reload development mode |
| `node scripts/db-migrate.mjs` | Run tracked Drizzle database migrations inside `server` |
| `node scripts/db-seed.mjs` | Run the idempotent sample data seed script |
| `node scripts/db-reset.mjs --yes` | Drop/reset, migrate, and re-seed the local database |
| `node scripts/clean.mjs` | Stop containers and clean local build artifacts |

## Running Tests & Checks

```bash
# Backend typecheck, build, and unit tests
cd server
npm run typecheck
npm run build
npm test

# Frontend production build and unit tests
cd ../client
npm run build -- --configuration production
npm test -- --watch=false
```

## Repository Structure

```text
Aegis/
├── .github/workflows/      # GitHub Actions CI (server, client, Compose validation)
├── client/                 # Angular 21 + PrimeNG 21 SPA (Nginx in production Docker)
│   ├── public/assets/      # Brand SVG identity & runtime config.json
│   └── src/app/            # Core auth/theme/layout shell + feature modules
├── server/                 # Node 24 + Express 5 + TypeScript REST API
│   ├── drizzle/            # Tracked SQL migrations & snapshots
│   └── src/                # Config, DB schema/seed, middleware, modules, utils
├── docs/                   # PRD.md, DEVELOPER_SETUP.md, OPERATIONS.md
│   └── screenshots/        # Curated UI screenshots used in this README
├── scripts/                # Cross-platform Docker & DB helper scripts (.mjs)
├── docker-compose.yml      # Full containerized stack (:8080)
├── docker-compose.dev.yml  # Hot-reload development override (:4200 / :3000)
├── .env.example            # Documented environment variable template
└── LICENSE                 # MIT License
```

## Documentation

- [Product Requirements & Architecture](docs/PRD.md)
- [Developer Setup Guide](docs/DEVELOPER_SETUP.md)
- [Operations Runbook](docs/OPERATIONS.md)
- [Docs Index](docs/README.md)

## Future Enhancements

Planned ideas outside the current release (kept decoupled from core scheduling workflows):

- **API & Concurrency Test Suite:** Reusable Vitest + Supertest integration tests covering auth, RBAC, booking race conditions, token release on cancel, and audit redaction.
- **Notifications & Password Reset:** Automated email, SMS, or WhatsApp appointment reminders and self-service password reset flows.
- **Optional OAuth Sign-In:** Social login (e.g., Google OAuth) alongside local email/password authentication.
- **Waiting-Room Display & Analytics:** Real-time TV queue board and clinic utilization/throughput reporting.
- **Telemedicine, Billing & Multi-Clinic:** Online payments, video consultations, digital prescriptions, and multi-tenant clinic support.

## License

Licensed under the [MIT License](LICENSE) &copy; 2026 Abhijith Reji.
