from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import models  # noqa: F401  (register tables on Base)
from .config import settings
from .db import Base, SessionLocal, engine
from .routers import (
    auth,
    comments,
    counselling,
    daily_report,
    daywork,
    imports,
    invoices,
    leads,
    modules,
    notifications,
    products,
    public,
    reports,
    resumes,
    search,
    stages,
    stats,
    users,
    verticals,
)
from .seed import (
    seed_admin,
    seed_counselling_rounds,
    seed_modules,
    seed_stages,
    seed_verticals,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables + seed admin on startup
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_modules(db)
        seed_verticals(db)
        seed_stages(db)
        seed_counselling_rounds(db)
        seed_admin(db)
    finally:
        db.close()
    yield


app = FastAPI(title="CRM API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(modules.router)
app.include_router(verticals.router)
app.include_router(users.router)
app.include_router(stages.router)
app.include_router(products.router)
app.include_router(counselling.router)
app.include_router(leads.router)
app.include_router(public.router)
app.include_router(comments.router)
app.include_router(imports.router)
app.include_router(stats.router)
app.include_router(daywork.router)
app.include_router(daily_report.router)
app.include_router(search.router)
app.include_router(notifications.router)
app.include_router(reports.router)
app.include_router(invoices.router)
app.include_router(resumes.router)


@app.get("/")
def root():
    return {"service": "CRM API", "status": "ok"}


@app.get("/health")
def health():
    return {"status": "healthy"}
