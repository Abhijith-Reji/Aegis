# Git Workflow Guide

This file explains what to do manually. It does not require any automatic git actions.

## Basic Daily Flow

From the repo root `D:\Development Server\Aegis`:

```powershell
git status
```

Check what changed before doing anything else.

## Starting New Work

If you want a new branch:

```powershell
git checkout -b feature/login-ui
```

Suggested naming:

- `feature/...`
- `fix/...`
- `refactor/...`
- `docs/...`

## Reviewing Your Changes

Before staging:

```powershell
git diff
```

If you want to inspect one file:

```powershell
git diff -- aegis-frontend/src/app/app.routes.ts
```

## Staging

Prefer staging exact files, not everything blindly.

```powershell
git add docs/FRONTEND_DEVELOPMENT.md
git add aegis-backend/src/app.js
git add aegis-backend/database
```

Avoid defaulting to:

```powershell
git add .
```

Use it only if you are sure every change belongs in the same commit.

## Check What Is Staged

```powershell
git diff --staged
```

## Commit

Use a focused message:

```powershell
git commit -m "Add database reset scripts and development guides"
```

Good commit message examples:

- `Add login UI and JWT session restore`
- `Refactor backend into dedicated database layer`
- `Add backend reset script and seed workflow`
- `Write frontend and backend architecture guides`

## Pull Latest Changes

If you collaborate and need latest remote changes:

```powershell
git pull --rebase
```

## Push

For a new branch:

```powershell
git push -u origin feature/login-ui
```

For later pushes:

```powershell
git push
```

## Useful Read-Only Commands

```powershell
git log --oneline --decorate -n 15
git branch
git status
```

## Recommended Commit Discipline

- Keep docs and code in the same commit only when they belong to the same feature.
- Keep frontend and backend changes together only when the feature requires both.
- Run the relevant checks before committing.
- Read `git diff --staged` before every commit.
