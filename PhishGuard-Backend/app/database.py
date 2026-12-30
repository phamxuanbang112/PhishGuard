from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.config import cfg

engine = create_engine(cfg.database_url, pool_pre_ping=True, hide_parameters=True)


def database():
    with Session(engine, expire_on_commit=False) as db:
        yield db
