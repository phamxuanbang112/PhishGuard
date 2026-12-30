from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from app.database import database
from app import schemas as s
from app.security import actor, Actor, limit
from app.services.checks import check_url
from app.routers.auth import reply

router = APIRouter()


@router.post("/check", response_model=s.Checked)
def check(
    body: s.Check,
    request: Request,
    who: Actor = Depends(actor),
    db: Session = Depends(database),
):
    limit(request, "check")
    cid = check_url(db, who, body.original_url)
    return reply(db, who, cid)
