# Frontend Development Guide

## Location

- App folder: `aegis-frontend`

## Install

From `D:\Development Server\Aegis\aegis-frontend`:

```powershell
npm.cmd install
```

## Run In Development

The frontend is configured with `proxy.conf.json`, so `/api` calls are forwarded to the backend on port `3000`.

From `D:\Development Server\Aegis\aegis-frontend`:

```powershell
npm.cmd start
```

Angular dev server:

- URL: `http://localhost:4200`

## Backend Requirement During Frontend Development

The login screen needs the backend running.

Typical local flow:

1. Start PostgreSQL.
2. Reset and seed the backend database.
3. Start the backend.
4. Start the frontend.

Commands:

```powershell
cd "D:\Development Server\Aegis\aegis-backend"
.\reset-db.bat
npm.cmd run dev
```

```powershell
cd "D:\Development Server\Aegis\aegis-frontend"
npm.cmd start
```

## Production Build

From `D:\Development Server\Aegis\aegis-frontend`:

```powershell
npm.cmd run build
```

Build output:

- `aegis-frontend\dist\aegis-frontend`

## Current Frontend Login Notes

- Login route: `/login`
- Protected route: `/dashboard`
- JWT is stored in `localStorage`
- Angular HTTP interceptor adds `Authorization: Bearer <token>`
- App initialization restores the user session through `GET /api/me`

## Recommended Frontend Development Rules

- **Theming & UI:** Use PrimeNG components with the Aura theme preset (configured in `app.config.ts`). Apply the custom color variables and styles defined in `styles.scss` for a unified aesthetic across all new UIs.
- **Table Layouts:** When building data grids, wrap them in a `<p-card styleClass="flex-table-card">` and set `scrollHeight="flex"` on the `<p-table>`. This custom utility class forces the grid to dynamically stretch and fill vertical screen space while anchoring the paginator to the bottom.
- **Dual-Role Components:** When building features like Book Appointment or View Demographics, design them to handle both `patient` and `admin/staff` users. Use `AuthService.currentUser()` to determine the layout context (e.g., hiding a patient selector for patients, but showing it for admins).
- Put business features inside `src/app/features/<feature-name>`.
- Put cross-cutting infrastructure inside `src/app/core`.
- Keep route guards, interceptors, auth models, and services under `core/auth`.
- Keep page-level components in feature folders.
- When adding a new module later, create a folder under `features` first instead of adding loose files directly under `app`.
- Keep API access inside injectable services, not directly inside templates.

## Adding A New Frontend Feature

Suggested folder pattern:

```text
src/app/features/appointments/
  appointments-page.component.ts
  appointments-page.component.html
  appointments-page.component.scss
  appointments.service.ts
  appointments.models.ts
```

## Pre-Commit Frontend Checks

Run these before committing frontend changes:

```powershell
cd "D:\Development Server\Aegis\aegis-frontend"
npm.cmd run build
```
