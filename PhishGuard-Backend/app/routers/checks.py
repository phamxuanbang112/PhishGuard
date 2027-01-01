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


@router.post("/check/online")
def online_check(
    body: s.OnlineRequest, request: Request,
    who: Actor = Depends(actor), db: Session = Depends(database),
):
    from fastapi import HTTPException
    from sqlalchemy import select
    from app.models import url_checks
    from app.services.online import lookup
    from app.security import lookup as session_actor

    who.require("user")
    if not body.consent or not (body.google or body.vt):
        raise HTTPException(422, "Cần xác nhận và chọn nguồn")
    limit(request, "online")
    c = url_checks.c
    url = db.scalar(select(c.normalized_url).where(c.check_id == int(body.check_id), c.user_id == who.uid))
    if not url:
        raise HTTPException(404, "Không tìm thấy lượt kiểm tra")
    db.commit()
    result = lookup(url, [name for name in ("google","vt") if getattr(body,name)])
    if session_actor(db, who.key) != who:
        raise HTTPException(401, "Phiên đã hết hạn")
    return result
