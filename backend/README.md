# St. Peter's Higher Primary School — Staff Portal API (`backend/`)

Decoupled REST API powering authenticated staff workflows (attendance, marks, circulars, audit logs, and backups) while keeping the public static website in the repository root isolated, fast, and privacy-first.

## Privacy & Architecture Boundary
- **Public static site (`index.html`, `results.html`, etc.)**: Zero login dependencies and strictly aggregate results.
- **Public API (`GET /api/public/results`, `GET /api/public/circulars`)**: Returns published aggregate results and public circulars with `Cache-Control: public, max-age=300, stale-while-revalidate=600` and gzip/brotli compression. Individual student names, roll numbers, admission numbers, or personal marks are **never** exposed without authentication.
- **Staff Portal (`staff.html` + `/api/staff/*`)**: Protected by HMAC-SHA256 JWT tokens, server-side RBAC (`ADMIN`, `TEACHER`, `VIEWER`), assigned-class checks for `TEACHER`, `Cache-Control: no-store`, and immutable `audit_logs`.

## Quick Start (Local Development — Zero External Packages Required)

Requires **Node.js 22+** (uses built-in `http`, `crypto`, `zlib`, and `node:sqlite`):

```bash
# 1. Configure environment
cp backend/.env.example backend/.env

# 2. Start the API server (from repo root or backend/)
npm --prefix backend start
```

The API listens on `http://127.0.0.1:4000` by default. To start both the static frontend (`http://127.0.0.1:8000`) and API locally:
1. Terminal 1: `npm start`
2. Terminal 2: `npm --prefix backend start`
3. Open `staff.html` from the footer link **Staff Portal**.

## Development Seed Accounts (`NODE_ENV !== "production"`)

Created automatically in local development SQLite (`./data/school-portal.sqlite`):

| Role | Username | Default Dev Password | Assigned Classes / Access |
| :--- | :--- | :--- | :--- |
| `ADMIN` | `admin` | `AdminDevPass#2026` | Full access (students, attendance, marks, circulars, users, audit logs, backups) |
| `TEACHER` | `teacher_v` | `TeacherDevPass#2026` | Read/write attendance & marks for **Class V (Section A)** only |
| `VIEWER` | `viewer_staff` | `ViewerDevPass#2026` | Read-only aggregate reports & circulars |

Change passwords or override via `DEV_ADMIN_PASSWORD`, `DEV_TEACHER_PASSWORD`, `DEV_VIEWER_PASSWORD`, and set a strong `JWT_SECRET` (`>= 32` chars) before production deployment.

## PostgreSQL Setup (Production)

```bash
createdb st_peters_school
psql "$DATABASE_URL" -f backend/db/schema.sql
psql "$DATABASE_URL" -f backend/db/seed.sql
```

## API Endpoints Summary

### Public (`Cache-Control: public, max-age=300, stale-while-revalidate=600`)
- `GET /api/health`
- `GET /api/public/results?year=2025-26&page=1&limit=20&fields=class_name,pass_percentage`
- `GET /api/public/circulars?page=1&limit=20&fields=id,title,title_kn,published_at`

### Authentication (`Cache-Control: no-store`)
- `POST /api/auth/login` (`{ "username": "...", "password": "..." }`)
- `GET /api/auth/me`

### Staff RBAC (`Authorization: Bearer <token>`, `Cache-Control: no-store`)
- `GET /api/staff/reports/aggregate` (`ADMIN`, `TEACHER`, `VIEWER`)
- `GET /api/staff/circulars` (`ADMIN`, `TEACHER`, `VIEWER`)
- `POST /api/staff/circulars` (`ADMIN`)
- `GET /api/staff/students?className=Class+V&page=1&limit=20&fields=id,full_name,roll_no` (`ADMIN`, assigned `TEACHER`)
- `POST /api/staff/students` (`ADMIN`)
- `GET /api/staff/attendance?date=2026-10-15&page=1&limit=20` (`ADMIN`, assigned `TEACHER`)
- `POST /api/staff/attendance` & `DELETE /api/staff/attendance/:id` (`ADMIN`, assigned `TEACHER`; writes immutable `audit_logs`)
- `GET /api/staff/marks?termExam=Mid-Term&page=1&limit=20` (`ADMIN`, assigned `TEACHER`)
- `POST /api/staff/marks` & `DELETE /api/staff/marks/:id` (`ADMIN`, assigned `TEACHER`; writes immutable `audit_logs`)
- `GET /api/staff/users` & `POST /api/staff/users` (`ADMIN`)
- `GET /api/staff/audit-logs?page=1&limit=20` (`ADMIN`)
- `POST /api/staff/backups` (`ADMIN`)

## Automated Backups (Exam Season & Daily Schedule)

- **Linux/macOS (`cron`)** — daily at 10:30 PM (and recommended pre-exam snapshots every 6 hours during term exams):
  ```cron
  30 22 * * * /bin/bash /path/to/GovtSchool/backend/scripts/backup-db.sh >> /var/log/school-backup.log 2>&1
  ```
- **Windows Task Scheduler**:
  Create a scheduled task running daily (and every 6 hours during term exams):
  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\path\to\GovtSchool\backend\scripts\backup-db.ps1"
  ```

## Verification

```bash
npm --prefix backend test
```
