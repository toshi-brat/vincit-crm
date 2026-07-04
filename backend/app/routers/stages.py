from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import require_admin, require_vertical, user_vertical_ids
from ..models import Lead, Stage, User
from ..schemas import StageCreate, StageOut, StageReorder, StageUpdate

router = APIRouter(prefix="/stages", tags=["stages"])


@router.get("", response_model=list[StageOut])
def list_stages(
    db: Session = Depends(get_db),
    vertical_id: int = Depends(require_vertical),
):
    return db.scalars(
        select(Stage).where(Stage.vertical_id == vertical_id).order_by(Stage.order)
    ).all()


@router.post("", response_model=StageOut, status_code=201)
def create_stage(
    payload: StageCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    if payload.vertical_id not in user_vertical_ids(db, admin):
        raise HTTPException(status_code=403, detail="No access to this vertical")
    max_order = (
        db.scalar(
            select(func.max(Stage.order)).where(
                Stage.vertical_id == payload.vertical_id
            )
        )
        or 0
    )
    stage = Stage(order=max_order + 1, **payload.model_dump())
    db.add(stage)
    db.commit()
    db.refresh(stage)
    return stage


@router.patch("/{stage_id}", response_model=StageOut, dependencies=[Depends(require_admin)])
def update_stage(stage_id: int, payload: StageUpdate, db: Session = Depends(get_db)):
    stage = db.get(Stage, stage_id)
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(stage, k, v)
    db.commit()
    db.refresh(stage)
    return stage


@router.post("/reorder", response_model=list[StageOut], dependencies=[Depends(require_admin)])
def reorder_stages(payload: StageReorder, db: Session = Depends(get_db)):
    for idx, sid in enumerate(payload.order):
        stage = db.get(Stage, sid)
        if stage:
            stage.order = idx
    db.commit()
    return db.scalars(select(Stage).order_by(Stage.order)).all()


@router.delete("/{stage_id}", status_code=204, dependencies=[Depends(require_admin)])
def delete_stage(stage_id: int, move_to: int | None = None, db: Session = Depends(get_db)):
    stage = db.get(Stage, stage_id)
    if not stage:
        raise HTTPException(status_code=404, detail="Stage not found")
    siblings = db.scalar(
        select(func.count(Stage.id)).where(Stage.vertical_id == stage.vertical_id)
    )
    if siblings <= 1:
        raise HTTPException(
            status_code=400, detail="Cannot delete the last stage in a vertical"
        )

    lead_count = db.scalar(select(func.count(Lead.id)).where(Lead.stage_id == stage_id))
    if lead_count:
        if not move_to:
            raise HTTPException(
                status_code=400,
                detail="Stage has leads; pass ?move_to=<stage_id> to relocate them",
            )
        target = db.get(Stage, move_to)
        if not target or target.id == stage_id:
            raise HTTPException(status_code=400, detail="Invalid move_to stage")
        db.query(Lead).filter(Lead.stage_id == stage_id).update(
            {Lead.stage_id: move_to}
        )
    db.delete(stage)
    db.commit()
