from fastapi import APIRouter, Depends, Response, Request, HTTPException
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from argon2.exceptions import VerificationError, InvalidHashError
from app import schemas as s
from app.database import database
from app.models import users
from app.security import actor, Actor, hasher, rotate, limit
from app.repositories import build_snapshot

router = APIRouter()


def reply(db, who, check_id=None):
    data = build_snapshot(db, who)
    db.commit()
    return (
        s.Checked(data=data, check_id=str(check_id)) if check_id else s.Reply(data=data)
    )


@router.get("/session", response_model=s.Reply)
def session(who: Actor = Depends(actor), db: Session = Depends(database)):
    return reply(db, who)


def create_user(db, body, role="user"):
    db.execute(
        users.insert().values(
            full_name=body.full_name,
            email=body.email,
            password_hash=hasher.hash(body.password),
            role=role,
        )
    )


@router.post("/register", response_model=s.Reply)
def register(
    body: s.Register,
    request: Request,
    who: Actor = Depends(actor),
    db: Session = Depends(database),
):
    limit(request, "register")
    if who.uid:
        raise HTTPException(409, "Hãy đăng xuất trước")
    create_user(db, body)
    return reply(db, who)


@router.post("/login", response_model=s.Reply)
def login(
    body: s.Login,
    request: Request,
    response: Response,
    who: Actor = Depends(actor),
    db: Session = Depends(database),
):
    limit(request, "login")
    row = db.execute(
        select(users).where(func.lower(users.c.email) == body.email).with_for_update()
    ).first()
    try:
        if not row or not hasher.verify(row.password_hash, body.password):
            raise HTTPException(401, "Sai thông tin đăng nhập")
    except (VerificationError, InvalidHashError):
        raise HTTPException(401, "Sai thông tin đăng nhập")
    if not row.is_active:
        raise HTTPException(403, "Tài khoản bị khóa")
    return reply(db, rotate(db, response, who.key, row.user_id, row.role))


@router.post("/logout", response_model=s.Reply)
def logout(
    response: Response, who: Actor = Depends(actor), db: Session = Depends(database)
):
    return reply(db, rotate(db, response, who.key))
