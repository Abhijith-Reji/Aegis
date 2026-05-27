# Backend Architecture Guide

## Current Structure

```text
aegis-backend/
  database/
    config.js
    connections/
    repositories/
    scripts/
    sql/
  src/
    config/
    middleware/
    routes/
    services/
    utils/
  server.js
```

## Layer Responsibilities

### `database/`

This folder is the dedicated database layer.

Use it for:

- PostgreSQL connection config
- admin DB connection
- app DB connection pool
- SQL schema files
- data seed scripts
- database reset scripts
- repository classes that directly query PostgreSQL

Nothing in this folder should know about Express routing.

### `src/services/`

Use services for business rules:

- login rules
- password verification
- token issuance
- role checks
- future appointment rules
- scheduling conflict rules

Services can call repositories, but they should not build SQL directly.

### `src/routes/`

Use routes for HTTP wiring only:

- request parsing
- response shape
- middleware composition

Routes should call services, not implement business logic inline.

### `src/middleware/`

Use middleware for:

- JWT authentication
- request validation
- error handling
- future role authorization

### `src/utils/`

Keep small framework-agnostic helpers here:

- custom errors
- shared validation helpers

## Request Flow

Current login flow:

1. `POST /api/login`
2. route validates request body
3. `AuthService.login()` runs business logic
4. `UserRepository.findByEmail()` loads user from PostgreSQL
5. service verifies password with `bcrypt`
6. service returns JWT and sanitized user

## Database Flow

Current database lifecycle:

1. `database/scripts/reset-database.js`
2. connect to admin database
3. drop and recreate app database
4. run SQL schema files in sorted order
5. seed auth user

This keeps application startup clean and keeps destructive DB operations out of runtime request handling.

## Recommended Future Backend Growth

As the product expands, move to feature modules like this:

```text
src/
  modules/
    auth/
      auth-routes.js
      auth-service.js
    appointments/
      appointment-routes.js
      appointment-service.js
    doctors/
      doctor-routes.js
      doctor-service.js
    schedules/
      schedule-routes.js
      schedule-service.js
```

Database repositories can stay under:

```text
database/repositories/
```

Implemented Repositories:

- `user-repository.js`
- `doctor-repository.js`
- `patient-repository.js`
- `schedule-repository.js`
- `appointment-repository.js`
- `settings-repository.js`

## Development Rules

- Do not put SQL in Express route files.
- Do not put auth token logic in repository files.
- Keep schema changes inside `database/sql`.
- For local destructive resets, use `db:reset` or `reset-db.bat` only.
- For production, never use the reset script.
