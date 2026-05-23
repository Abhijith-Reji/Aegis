# Frontend Architecture Guide

## Current Structure

```text
aegis-frontend/
  src/
    app/
      core/
        auth/
      features/
        dashboard/
        login/
      app.config.ts
      app.routes.ts
      app.ts
```

## Layering Rules

### `core/`

Use `core/` for global infrastructure:

- authentication
- HTTP interceptors
- route guards
- app-wide models
- future API configuration

### `features/`

Use `features/` for user-facing business modules:

- login
- dashboard
- appointments
- doctors
- patients
- schedules

Each feature should own its page components and its own service/model files when those files are feature-specific.

## Routing Rules

- Keep top-level routes in `app.routes.ts`.
- Use `canActivate` guards for protected areas.
- When the app grows, lazy load each major feature route.

Recommended future route direction:

```text
/login
/dashboard
/appointments
/doctors
/patients
/schedules
/admin/users
```

## Auth Flow

1. User opens `/login`
2. Login form posts to `POST /api/login`
3. Backend returns JWT + sanitized user object
4. Frontend stores token in `localStorage`
5. App initializer calls `GET /api/me` on reload
6. Protected pages use `authGuard`

## Component Rules

- Keep page containers responsible for loading data and handling actions.
- Move reusable UI elements into a future shared folder only when they are used more than once.
- Do not put direct `HttpClient` calls into every component once the app starts growing. Put them in feature services.

## Suggested Future Expansion

When you add more features, introduce this shape:

```text
src/app/
  core/
  features/
  shared/
```

Use `shared/` only for actually shared pieces:

- reusable cards
- form field wrappers
- table layouts
- status badges

Do not create `shared/` too early for single-use code.
