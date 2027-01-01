from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy import select, delete, func
from sqlalchemy.orm import Session
from app import schemas as s
from app.database import database
from app.models import (
    url_checks as c,
    phishing_reports as r,
    alerts as a,
    users as u,
    sessions,
)
from app.security import actor, Actor, limit
from app.routers.auth import reply

router = APIRouter()


@router.post("/report", response_model=s.Reply)
def report(
    body: s.Report,
    request: Request,
    who: Actor = Depends(actor),
    db: Session = Depends(database),
):
    who.require("user")
    limit(request, "report")
    cid = int(body.check_id)
    if not db.scalar(
        select(c.c.check_id).where(c.c.check_id == cid, c.c.user_id == who.uid)
    ):
        raise HTTPException(404, "Không tìm thấy lượt")
    db.execute(r.insert().values(check_id=cid, user_id=who.uid, reason=body.reason))
    return reply(db, who)


@router.post("/read", response_model=s.Reply)
def read(body: s.Read, who: Actor = Depends(actor), db: Session = Depends(database)):
    who.require("user")
    result = db.execute(
        a.update()
        .where(
            a.c.alert_id == int(body.alert_id),
            a.c.user_id == who.uid,
            a.c.check_id.in_(select(c.c.check_id).where(c.c.user_id == who.uid)),
        )
        .values(is_read=True)
    )
    if not result.rowcount:
        raise HTTPException(404, "Không tìm thấy cảnh báo")
    return reply(db, who)


@router.post("/review", response_model=s.Reply)
def review(
    body: s.Review, who: Actor = Depends(actor), db: Session = Depends(database)
):
    who.require("admin")
    rid = int(body.report_id)
    status = db.scalar(select(r.c.status).where(r.c.report_id == rid).with_for_update())
    if status is None:
        raise HTTPException(404, "Không tìm thấy báo cáo")
    if status != "pending":
        raise HTTPException(409, "Báo cáo không còn chờ")
    db.execute(
        r.update()
        .where(r.c.report_id == rid)
        .values(
            status="confirmed" if body.status == "approved" else "rejected",
            reviewed_at=func.clock_timestamp(),
        )
    )
    return reply(db, who)


@router.post("/account", response_model=s.Reply)
def account(
    body: s.Account, who: Actor = Depends(actor), db: Session = Depends(database)
):
    who.require("admin")
    uid = int(body.user_id)
    if uid == who.uid:
        raise HTTPException(403, "Không thay đổi chính mình")
    if not db.execute(
        u.update().where(u.c.user_id == uid).values(is_active=body.is_active)
    ).rowcount:
        raise HTTPException(404, "Không tìm thấy tài khoản")
    if not body.is_active:
        db.execute(delete(sessions).where(sessions.c.user_id == uid))
    return reply(db, who)


@router.get("/admin/sources")
def sources(who: Actor = Depends(actor)):
    who.require("admin")
    from app.services.reputation import status
    from app.services.online import providers
    return {**status(), "online": {k: p.stats() for k, p in providers.items()}}
