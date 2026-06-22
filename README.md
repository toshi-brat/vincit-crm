# CRM

Self-hosted CRM for managing marketing leads (Meta Ads + LinkedIn). Upload leads
via Excel, assign to team members, move through an editable pipeline, comment,
and track activity.

**Stack:** React (Vite + Tailwind) · FastAPI (Python) · PostgreSQL

## Roles

- **Admin** — manage team, edit pipeline stages, import Excel, assign leads, see all.
- **Member** — see assigned leads, move them in the pipeline, comment.

## Run with Docker (recommended)

```bash
cp .env.example .env      # edit secrets
docker compose up --build
```

- Frontend: http://localhost:5173
- API: http://localhost:8000 (docs at /docs)

## Run locally (no Docker)

Need: Python 3.12+, Node 20+, a running PostgreSQL.

### 1. Postgres

Create a database `crm` and a user matching `.env`. Or run just the DB via Docker:

```bash
docker compose up db
```

### 2. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
# source .venv/bin/activate     # macOS/Linux
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

## Project layout

```
backend/    FastAPI app, SQLAlchemy models, Alembic migrations
frontend/   React app (pages, components, api client)
docker-compose.yml
```

## Build phases

1. Scaffold ✅
2. Auth + users
3. Leads core
4. Excel import
5. Assignment
6. Pipeline kanban
7. Comments / timeline
8. Dashboard
9. Polish + deploy
