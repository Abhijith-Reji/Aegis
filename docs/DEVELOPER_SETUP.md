# Aegis — Developer Setup Guide

Complete guide for running **Aegis — Smart Healthcare Scheduler** locally using Docker Compose (recommended) or directly on your host machine.

## Prerequisites

- **Docker Desktop / Docker Engine** with Compose v2 (`docker compose version`)
- **Node.js 24 LTS** & **npm 11+** (only required for running scripts/tests on the host without Docker)

## 1. Quick Start (Docker — Recommended)

```bash
# 1. Create local environment file
cp .env.example .env

# 2. Generate a strong JWT_SECRET and put it in .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

# 3. Build and start PostgreSQL 18 + API + Nginx Frontend
docker compose up --build -d

# 4. Verify all containers are healthy
docker compose ps

# 5. (Optional) Load realistic demo doctors, schedules, patients, and accounts
node scripts/db-seed.mjs
```

Open:
- **Web App (Nginx + Angular 21):** `http://localhost:8080`
- **API Health Check:** `http://localhost:8080/api/health`

## 2. Seed Accounts (Development Only)

When you run `node scripts/db-seed.mjs` (never run automatically on container startup), the following accounts are created from your `.env` values:

| Role | Default Email | Default Password |
| :--- | :--- | :--- |
| Admin | `admin@aegis.local` | `ChangeMe@Admin123` |
| Staff | `staff@aegis.local` | `ChangeMe@Staff123` |
| Patient | `patient@aegis.local` | `ChangeMe@Patient123` |

Always change these passwords in `.env` outside local development.

## 3. Hot-Reload Development Mode (Docker Override)

```bash
node scripts/dev.mjs
# or directly:
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Ports in dev override:
- Frontend (Angular dev server w/ `/api` proxy): `http://localhost:4200`
- Backend API (`tsx watch`): `http://localhost:3000/api/health`
- PostgreSQL 18: `localhost:5432`

## 4. Running Without Docker (Host Node 24 + External Postgres 18)

```bash
# Start Postgres only (or point DATABASE_URL at your local Postgres 18 instance)
docker compose up -d db

# Backend
cd server
npm install
npm run db:migrate
npm run db:seed
npm run dev

# Frontend (separate terminal)
cd client
npm install
npm start
```

## 5. Runtime API Configuration (`config.json`)

The Angular bundle loads `/assets/config.json` at startup via `provideAppInitializer` (before bootstrapping routes).
- Behind Docker Nginx: `{ "apiBaseUrl": "/api" }` (Nginx reverse-proxies `/api/` to `http://server:3000`).
- Future Electron desktop packaging: swap `/assets/config.json` to `{ "apiBaseUrl": "https://your-clinic-host/api" }` without rebuilding the Angular bundle.

## 6. Running Tests & Type Checks

```bash
# Backend typecheck + Vitest API & concurrency tests
cd server
npm run typecheck
npm test

# Frontend production build + Vitest unit tests
cd client
npm run build
npm test
```

## 7. Generating New Drizzle Schema Migrations

Whenever you modify `server/src/db/schema.ts`:

```bash
cd server
npm run db:generate
# Review the generated SQL file under server/drizzle/
npm run db:migrate
```
