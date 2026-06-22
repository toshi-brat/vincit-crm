from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import Stage
from ..schemas import StageOut

router = APIRouter(prefix="/stages", tags=["stages"])


@router.get("", response_model=list[StageOut])
def list_stages(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.scalars(select(Stage).order_by(Stage.order)).all()
