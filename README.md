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
  <img alt="Angular 21" src="https://img.shields.io/badge/Angular-21-dd0031?logo=angular&logoColor=white" />
  <img alt="PrimeNG 21" src="https://img.shields.io/badge/PrimeNG-21_Aura-10b981" />
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white" />
  <img alt="Express 5" src="https://img.shields.io/badge/Express-5-111827?logo=express&logoColor=white" />
  <img alt="PostgreSQL 18" src="https://img.shields.io/badge/PostgreSQL-18-4169e1?logo=postgresql&logoColor=white" />
  <img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-059669" />
</p>

---

## Overview

**Aegis** is a full-stack healthcare scheduling platform built for outpatient clinics and diagnostic centers. It pairs a clinical **Light / Dark** interface with a transaction-safe token engine that prevents double bookings under concurrent requests while enforcing strict role-based access control and sanitized audit logging.

> **No dummy UI data:** Dashboards, token grids, queue lanes, schedules, and audit logs are backed directly by PostgreSQL via Drizzle ORM migrations and an explicit, idempotent seed script.

## Screenshots

*Captured from the running app at `1280×800` using local seeded demo data (`node scripts/db-seed.mjs`).*

| Admin Dashboard (Dark) | Admin Dashboard (Light) |
| :---: | :---: |
| ![Admin Dashboard in Dark mode](docs/screenshots/dashboard-dark.png) | ![Admin Dashboard in Light mode](docs/screenshots/dashboard-light.png) |
| **Token Booking Grid (`/book`)** | **Appointments Queue (`/appointments`)** |
| ![Movie-ticket-style token booking grid](docs/screenshots/booking-tokens.png) | ![Filterable clinic token queue and bookings table](docs/screenshots/appointments.png) |
| **Weekly Schedules & Holidays (`/schedules`)** | **Patient Portal Dashboard** |
| ![Weekly recurring schedule manager](docs/screenshots/schedules.png) | ![Patient portal upcoming token and visit history](docs/screenshots/patient-portal.png) |

## Key Features (Phase 1)

- **Role-Based Auth & Patient Self-Registration**
  - JWT authentication with `bcrypt` hashing, fail-fast secret validation, and `Remember Me` storage mode (`localStorage` vs `sessionStorage`).
  - Transactional patient self-registration (`POST /api/auth/register`) creating linked user and HIS/RIS patient records atomically.
  - Three roles enforced on both API routes and frontend guards: `admin`, `staff`, and `patient`.
- **Movie-Ticket-Style Token Booking (`/book`)**
  - Dynamic, clinic-timezone-safe (`Asia/Kolkata` default) slot generation grouped into Morning and Afternoon sessions.
  - Displays break-window dividers, disabled booked slots, holiday/leave blocks, and a **"Slots Full"** banner with alternative date/clinician suggestions.
- **Concurrency-Safe Queue Engine**
  - Prevents race-condition double bookings using PostgreSQL row-level locking (`SELECT ... FOR UPDATE` on the doctor record inside a transaction) plus a partial unique index on active/completed tokens (`WHERE status <> 'CANCELLED'`).
  - Supports **Check-In**, **Complete**, and **Cancel** transitions (cancelled tokens immediately re-open for booking).
- **Doctor, Schedule & Holiday Management**
  - Full doctor CRUD with specialty, qualifications, room number, consultation fee, slot interval, and max token caps (`/doctors`).
  - Recurring `MON`–`SUN` schedules with break windows plus clinic-wide and doctor-specific holiday blocking (`/schedules`).
- **HIS/RIS Patient Portal**
  - Searchable patient demographics directory for Admin/Staff (`/patients`).
  - Self-service patient profile (`/profile`) and upcoming/past visit history (`/my-appointments`).
- **Operational Dashboards, Settings & Audit Trail**
  - Live KPI cards and today's queue lane powered by `/api/dashboard/summary` (zero mock data).
  - Tabbed Settings page with **General** clinic configuration and **Theme** preferences (Light / Dark / System, table density, reduced motion).
  - Transactional, sanitized audit trail (`/audit`) that strips passwords, tokens, and raw PII before writing.
- **Container-First & Desktop-Ready**
  - 3-service Docker Compose stack (`postgres:18-alpine`, `node:24-alpine`, `nginx:1.27-alpine`).
  - Runtime `/assets/config.json` API loader prepares the Angular SPA for future Electron desktop packaging.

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

### 2. Start the Stack (Production-Like Container Mode)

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

> On Windows Docker Desktop, host bind-mount edits may not always trigger `ng serve` / `tsx watch` reloads without restarting the container or enabling polling.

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
├── client/                 # Angular 21 + PrimeNG 21 SPA (Nginx in production Docker)
│   ├── public/assets/      # Brand SVG identity & runtime config.json
│   └── src/app/            # Core auth/theme/layout shell + Phase 1 feature modules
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

- [Product Requirements & Architecture (Phase 1 v2.0)](docs/PRD.md)
- [Developer Setup Guide](docs/DEVELOPER_SETUP.md)
- [Operations Runbook](docs/OPERATIONS.md)
- [Docs Index](docs/README.md)

## Roadmap

- **Phase 1 (Complete):** Auth/RBAC, doctors, recurring schedules & holidays, HIS/RIS patient portal, concurrency-safe token booking, live dashboards, themeable Settings, sanitized audit logs, Docker Compose deployment.
- **Phase 2 (Planned):** Reusable Supertest API & concurrency test suite, Electron desktop packaging (`.exe`), waiting-room TV queue display, automated notifications & password reset, optional Google OAuth, and multi-clinic support.

## License

Licensed under the [MIT License](LICENSE) &copy; 2026 Abhijith Reji.
