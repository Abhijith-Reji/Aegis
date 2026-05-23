# Backend Development Guide

## Location

- App folder: `aegis-backend`

## Install

From `D:\Development Server\Aegis\aegis-backend`:

```powershell
npm.cmd install
```

## Environment

Local backend environment file:

- `aegis-backend\.env`

The local file is already set up to use:

- host: `localhost`
- port: `5432`
- user: `postgres`
- database: `aegis`

## Database Setup

The backend no longer creates tables automatically during normal app startup.

Use the database scripts first.

### Fastest Full Rebuild

From `D:\Development Server\Aegis\aegis-backend`:

```powershell
.\update-db.bat
```

What it does:

1. Drops database `aegis` if it exists
2. Recreates database `aegis`
3. Runs all SQL files under `database/sql`
4. Seeds the default auth user

### Non-Destructive Seed

If the database already exists and you only want schema + seed logic applied without dropping the database:

```powershell
.\seed-db.bat
```

## Database Commands

From `D:\Development Server\Aegis\aegis-backend`:

```powershell
npm.cmd run db:create
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:reset
```

### Meaning

- `db:create`: create database if missing
- `db:migrate`: run schema SQL against the app database
- `db:seed`: apply schema if needed and upsert the seed user
- `db:reset`: full rebuild for local development

## Run In Development

From `D:\Development Server\Aegis\aegis-backend`:

```powershell
npm.cmd run dev
```

The server runs on:

- `http://localhost:3000`

## Run In Production Mode

From `D:\Development Server\Aegis\aegis-backend`:

```powershell
npm.cmd start
```

## Production Deployment Notes

This backend is plain Node.js, so there is no compile step right now.

Recommended production flow:

1. Set a production `.env`
2. Set a strong `JWT_SECRET`
3. Point `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` to the production database
4. Run `npm.cmd ci --omit=dev`
5. Run `npm.cmd run db:migrate`
6. Start with `npm.cmd start`

## Current API Endpoints

- `GET /api/health`
- `POST /api/login`
- `GET /api/me`

## Seed User

Current local seed user:

- email: `admin@aegis.local`
- password: `Aegis@123`
- role: `admin`

## Pre-Commit Backend Checks

Run these before committing backend changes:

```powershell
cd "D:\Development Server\Aegis\aegis-backend"
.\update-db.bat
```

Then start the backend and verify:

```powershell
npm.cmd run dev
```
