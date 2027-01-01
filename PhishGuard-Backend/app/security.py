from collections import deque
from dataclasses import dataclass
from datetime import datetime, timezone, timedelta
from threading import Lock
from time import monotonic
import secrets, hashlib
from argon2 import PasswordHasher, Type
from fastapi import Request, Response, Depends, HTTPException
from sqlalchemy import select, delete, func
from sqlalchemy.orm import Session
from app.config import cfg
from app.database import database
from app.models import sessions as t, users as u

hasher = PasswordHasher(type=Type.ID)
cookie = "pg_session"
buckets = {}
lock = Lock()


def limit(request, action):
    cap = {"login": 12, "register": 10, "check": 40, "online": 20, "report": 10}[action]
    now = monotonic()
    with lock:
        for key, q in list(buckets.items()):
            while q and q[0] <= now - 60:
                q.popleft()
            if not q:
                del buckets[key]
        q = buckets.setdefault((request.client.host, action), deque())
        if len(q) >= cap:
            raise HTTPException(429, "Quá nhiều yêu cầu")
        q.append(now)


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


@dataclass
class Actor:
    key: str
    uid: int | None
    role: str | None

    def require(self, role):
        if self.uid is None:
            raise HTTPException(401, "Cần đăng nhập")
        if self.role != role:
            raise HTTPException(403, "Không có quyền")


def rotate(db, response, old, uid=None, role=None):
    if old:
        db.execute(delete(t).where(t.c.token_hash == old))
    raw = secrets.token_urlsafe(32)
    life = timedelta(hours=cfg.session_hours)
    db.execute(
        t.insert().values(
            token_hash=digest(raw),
            user_id=uid,
            expires_at=datetime.now(timezone.utc) + life,
        )
    )
    response.set_cookie(
        cookie,
        raw,
        httponly=True,
        secure=cfg.cookie_secure,
        samesite="lax",
        max_age=int(life.total_seconds()),
        path="/",
    )
    return Actor(digest(raw), uid, role)


def lookup(db, key):
    row = db.execute(
        select(t.c.user_id, u.c.role, u.c.is_active)
        .select_from(t.outerjoin(u))
        .where(t.c.token_hash == key, t.c.expires_at > func.now())
    ).first()
    if row and (row.user_id is None or row.is_active):
        return Actor(key, row.user_id, row.role)


def actor(request: Request, response: Response, db: Session = Depends(database)):
    key = digest(request.cookies.get(cookie, ""))
    return lookup(db, key) or rotate(db, response, key)
