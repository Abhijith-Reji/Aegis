# Aegis Development Docs

Use these guides in this order when working on the project:

1. `FRONTEND_DEVELOPMENT.md`
2. `BACKEND_DEVELOPMENT.md`
3. `FRONTEND_ARCHITECTURE.md`
4. `BACKEND_ARCHITECTURE.md`
5. `GIT_WORKFLOW.md`

Current stack:

- Frontend: Angular 21
- Backend: Node.js + Express
- Database: PostgreSQL 18
- Auth: JWT + bcrypt

Current local database defaults:

- Host: `localhost`
- Port: `5432`
- User: `postgres`
- Database: `aegis`

The backend now uses a dedicated `database/` layer. Database creation, reset, migrations, and seed logic are no longer mixed into application startup.
