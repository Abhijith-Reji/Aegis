# Aegis — Operations Runbook

Standard operational commands for running, migrating, seeding, resetting, inspecting, and cleaning the containerized **Aegis** stack. All helper scripts under `scripts/` are cross-platform Node `.mjs` files (no Windows `.bat` scripts required).

## Lifecycle Commands

| Action | Command |
| :--- | :--- |
| **Start full stack (production-like)** | `docker compose up --build -d` |
| **Start hot-reload dev stack** | `node scripts/dev.mjs` |
| **Check service health** | `docker compose ps` |
| **Tail logs (all services)** | `docker compose logs -f` |
| **Tail API logs only** | `docker compose logs -f server` |
| **Stop containers (keep DB volume)** | `node scripts/clean.mjs` |
| **Stop & wipe DB volume (destructive)** | `node scripts/clean.mjs --volumes` |

## Database Operations

> **Migrations vs. Seeds:** The `server` container runs **tracked Drizzle migrations automatically on startup** (`dist/db/migrate.js`). Seed data is strictly separate and must be invoked explicitly.

| Action | Command |
| :--- | :--- |
| **Apply tracked migrations** | `node scripts/db-migrate.mjs` |
| **Load demo seed data (idempotent)** | `node scripts/db-seed.mjs` |
| **Reset schema & re-migrate (destructive)** | `node scripts/db-reset.mjs --yes` |
| **Open psql shell** | `docker compose exec db psql -U aegis -d aegis` |
| **Backup Postgres dump** | `docker compose exec -T db pg_dump -U aegis -d aegis > backup.sql` |
| **Restore Postgres dump** | `docker compose exec -T db psql -U aegis -d aegis < backup.sql` |

## Health Checks & Troubleshooting

- **API Health:** `curl http://localhost:8080/api/health` → returns `{ "status": "ok", "database": "up", "timezone": "Asia/Kolkata" }`
- **Nginx Health:** `curl http://localhost:8080/healthz` → returns `ok`
- **`JWT_SECRET must be set`:** Ensure `.env` exists at repo root with a `JWT_SECRET` of at least 32 characters.
- **Database not ready yet:** `server` waits for `db` (`pg_isready` healthcheck); if Postgres fails to start after a version upgrade, inspect `docker compose logs db`.
- **Clean Rebuild:** `docker compose down && docker compose build --no-cache && docker compose up -d`

## Security & Privacy Operations

- **No PII in logs:** The structured logger (`server/src/config/logger.ts`) and audit sanitizer (`server/src/utils/audit.ts`) automatically redact passwords, tokens, authorization headers, emails, phone numbers, DOBs, and medical notes.
- **Auth Rate Limiting:** `/api/auth/*` endpoints enforce `AUTH_RATE_LIMIT_MAX` requests per `RATE_LIMIT_WINDOW_MS`.
- **Production Secrets:** Rotate `JWT_SECRET` and `POSTGRES_PASSWORD` before exposing externally; place TLS termination in front of Nginx.
