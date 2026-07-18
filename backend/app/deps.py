from datetime import datetime, timezone

from fastapi import Depends, Header, HTTPException, Query, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import get_db
from .models import ApiKey, Module, Role, User, Vertical
from .security import decode_token, hash_api_key

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

_credentials_exc = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> User:
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise _credentials_exc
    user = db.get(User, int(payload["sub"]))
    if not user or not user.active:
        raise _credentials_exc
    return user


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required"
        )
    return user


def user_vertical_ids(db: Session, user: User) -> set[int]:
    """Vertical ids a user may access. Admins see every vertical."""
    if user.role == Role.admin:
        return set(db.scalars(select(Vertical.id)).all())
    return {v.id for v in user.verticals}


def require_vertical(
    vertical_id: int = Query(..., description="Active vertical (business line)"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> int:
    """Validate the caller may act inside the requested vertical; returns its id."""
    if vertical_id not in user_vertical_ids(db, user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No access to this vertical",
        )
    return vertical_id


def require_api_key(
    x_api_key: str | None = Header(None, alias="X-API-Key"),
    db: Session = Depends(get_db),
) -> ApiKey:
    """Authenticate an inbound request by its API key (X-API-Key header).
    Returns the active ApiKey and stamps last_used_at."""
    if not x_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing X-API-Key header"
        )
    key = db.scalar(select(ApiKey).where(ApiKey.key_hash == hash_api_key(x_api_key)))
    if not key or not key.active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked API key"
        )
    key.last_used_at = datetime.now(timezone.utc)
    db.commit()
    return key


def user_module_slugs(db: Session, user: User) -> set[str]:
    """Module slugs a user may open. Admins implicitly get every module."""
    if user.role == Role.admin:
        return {m.slug for m in db.scalars(select(Module)).all()}
    return {m.slug for m in user.modules}


def require_module(slug: str):
    """Dependency factory: gate an entire router behind module access."""

    def _dep(
        db: Session = Depends(get_db), user: User = Depends(get_current_user)
    ) -> User:
        if slug not in user_module_slugs(db, user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"No access to the {slug} module",
            )
        return user

    return _dep
