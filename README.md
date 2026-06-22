# CRM

Self-hosted CRM for managing marketing leads (Meta Ads + LinkedIn). Upload leads
via Excel, assign to team members, move them through an editable pipeline,
comment, and track activity.

**Stack:** React (Vite + Tailwind) · FastAPI (Python) · PostgreSQL

## Features

- **Auth + roles** — JWT login. Admin vs Member with server-enforced access.
- **Team management** — admin creates/disables team logins.
- **Excel import** — upload `.xlsx`, auto-map columns, dedupe by email/phone.
- **Leads** — searchable/filterable list (stage, source, assignee).
- **Assignment** — admin assigns/reassigns leads; members see only their own.
- **Pipeline** — drag-drop kanban; admin can add/rename/recolor/delete stages.
- **Comments + timeline** — per-lead notes, comments, and a full activity log.
- **Dashboard** — totals, won/lost, win rate, by stage / source / member.

## Roles

- **Admin** — manage team, edit pipeline stages, import Excel, assign leads, see all.
- **Member** — see assigned leads, move them in the pipeline, comment.

## Run with Docker (recommended)

```bash
cp .env.example .env      # edit secrets (JWT_SECRET, admin creds)
docker compose up --build
```

- Frontend: http://localhost:5173
- API: http://localhost:8000 (interactive docs at /docs)

**First login** uses the seeded admin from `.env`:
`ADMIN_EMAIL` / `ADMIN_PASSWORD` (default `admin@example.com` / `admin12345`).
Change these in `.env` before first run.

## Run locally (no Docker)

Need: Python 3.12+, Node 20+, a running PostgreSQL (or run just the DB via
`docker compose up db`).

```bash
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (source .venv/bin/activate on *nix)
pip install -r requirements.txt
uvicorn app.main:app --reload     # http://localhost:8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

Tables are created and the admin is seeded automatically on first API startup.

## Import a sheet

1. Log in as admin → **Import**.
2. Upload your `.xlsx`. Columns are auto-detected; map each lead field.
3. Optionally set a default source and assignee, then import.
   Duplicates (by email or phone) are skipped.

Generate a test file:

```bash
python scripts/make_sample_leads.py   # writes sample_leads.xlsx
```

## Backups

```bash
./scripts/backup.sh                                   # macOS/Linux / Git Bash
powershell -ExecutionPolicy Bypass -File scripts/backup.ps1   # Windows
```

Dumps to `./backups/`. Works against the Docker DB container or a native
Postgres (reads `.env`).

## Project layout

```
backend/    FastAPI app
  app/
    models.py      SQLAlchemy tables (users, stages, leads, comments, activity, imports)
    routers/       auth, users, leads, comments, stages, imports, stats
    services/      excel import, activity logging
frontend/   React app (pages, components, auth, api client)
scripts/    backup + sample-data helpers
docker-compose.yml
```

## Security notes

- Set a strong `JWT_SECRET` and change the default admin password before deploy.
- `.env` is gitignored — never commit real secrets.
- Passwords are bcrypt-hashed; members cannot see or edit other members' leads.

## Roadmap (not yet built)

- Auto-pull leads from Meta Lead Ads (webhook) and LinkedIn — v1 is Excel-only.
- Drag-reorder for pipeline stages.
- Email/notification on assignment.
