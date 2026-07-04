# Vincit Pathfinders CRM

Self-hosted CRM for managing education & careers leads across **two business
lines (verticals): MBBS and Careers**. Import leads from Excel, assign them to
your team, move them through an editable pipeline, tag them to a product
(university / visa type), comment, and track every action.

**Stack:** React (Vite + Tailwind) · FastAPI (Python) · PostgreSQL (Supabase in
production; any Postgres works).

## Features

- **Multi-vertical** — MBBS and Careers are fully segregated: separate leads,
  pipelines, products, and dashboards. Members are granted access per vertical
  (admins see all) and switch verticals from the sidebar.
- **Auth + roles** — JWT login. Admin vs Member, server-enforced.
- **Team management** — admin creates logins and assigns each member to one or
  more verticals.
- **Excel import** — upload `.xlsx`, auto-map columns (incl. NEET score, budget,
  location…), dedupe by email/phone within the vertical.
- **Leads** — searchable/filterable list; members can add their own.
- **Products** — universities (MBBS) or visa types (Careers), each with country,
  price, and details. Map a lead to a product to see demand per offering.
- **Pipeline** — styled kanban: drag-drop, ‹ › quick-move, or a per-card stage
  dropdown. Live search by name or phone. Editable stages per vertical.
- **Lead drawer** — full detail, inline edit, product select, notes, comments,
  and a timestamped activity timeline.
- **Dashboard** — per-vertical totals, won/lost, win rate, and breakdowns by
  stage / source / product / member.

## Roles

- **Admin** — manage team & verticals, edit pipeline stages, manage products,
  import Excel, assign leads, see everything in accessible verticals.
- **Member** — see own assigned leads in their vertical(s), add leads, move them
  in the pipeline, comment.

## Run locally

Need: Python 3.12+, Node 20+, and a Postgres database (a free Supabase project
works well).

```bash
# 1. Configure
cp .env.example .env      # set DATABASE_URL, JWT_SECRET, admin creds

# 2. Backend
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (source .venv/bin/activate on *nix)
pip install -r requirements.txt
uvicorn app.main:app --reload     # http://localhost:8000  (docs at /docs)

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

On first API startup the schema is created and seeded: the two verticals, a
default pipeline per vertical, and the admin from `.env`
(`ADMIN_EMAIL` / `ADMIN_PASSWORD`). **Change these before any real use.**

> Migrating an existing single-vertical database? Apply
> `backend/migrations/001_verticals.sql` (idempotent) once.

## Run with Docker

```bash
cp .env.example .env
docker compose up --build
```

`api` reads `DATABASE_URL` from `.env` (point it at your Postgres/Supabase).
Frontend on `:5173`/`:80`, API on `:8000`.

## Import a sheet

1. Log in as admin → pick the vertical in the sidebar → **Import**.
2. Upload `.xlsx`. Columns auto-detect; map each lead field.
3. Optionally set a default source and assignee, then import. Duplicates (by
   email or phone, within the vertical) are skipped.

Generate a test file: `python scripts/make_sample_leads.py`.

## Project layout

```
backend/    FastAPI app
  app/
    models.py      SQLAlchemy tables (verticals, users, stages, products,
                   leads, comments, activity, imports)
    routers/       auth, users, verticals, stages, products, leads,
                   comments, imports, stats
    services/      excel import, activity logging
  migrations/      one-off SQL migrations
frontend/   React app (pages, components, auth, vertical context, api client)
scripts/    backup + sample-data helpers
docker-compose.yml
```

## Security notes

- Set a strong `JWT_SECRET` and change the default admin password before deploy.
- `.env` is gitignored — never commit real secrets.
- Passwords are bcrypt-hashed; access is enforced by role and by vertical.

## Roadmap

- Auto-pull from Meta Lead Ads (webhook) + LinkedIn — v1 is Excel-only.
- Drag-reorder for pipeline stages.
- Email/notification on assignment.
- Custom domain + HTTPS.
