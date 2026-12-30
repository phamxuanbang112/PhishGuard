import argparse, getpass, json, secrets
from pathlib import Path
from sqlalchemy.orm import Session
from sqlalchemy import delete, func, text
from sqlalchemy.exc import IntegrityError
from pydantic import ValidationError


def main():
    p = argparse.ArgumentParser()
    p.add_argument(
        "action", choices=["admin", "user", "cleanup", "openapi", "init-env"]
    )
    args = p.parse_args()
    if args.action == "init-env":
        secret = secrets.token_hex(24)
        with open(".env", "x", encoding="utf8") as file:
            file.write(
                Path(".env.example")
                .read_text(encoding="utf8")
                .replace("REPLACE_ME", secret)
                .replace("POSTGRES_PASSWORD=", "POSTGRES_PASSWORD=" + secret)
            )
        return
    from app.database import engine
    from app.models import sessions
    from app.schemas import Register
    from app.routers.auth import create_user

    if args.action == "openapi":
        from app.main import app

        Path("docs/openapi.json").write_text(
            json.dumps(app.openapi(), ensure_ascii=False, indent=2), encoding="utf8"
        )
        return
    with Session(engine) as db:
        if args.action == "cleanup":
            print(
                "Phiên hết hạn:",
                db.execute(
                    delete(sessions).where(sessions.c.expires_at <= func.now())
                ).rowcount,
            )
            print(
                "Lượt bị gián đoạn:",
                db.execute(
                    text(
                        "UPDATE url_checks SET status='failed' WHERE status IN ('processing','pending') AND checked_at<now()-interval '10 minutes'"
                    )
                ).rowcount,
            )
        else:
            try:
                body = Register(
                    full_name=input("Tên: "),
                    email=input("Email: "),
                    password=getpass.getpass("Mật khẩu (8-256 ký tự): "),
                )
                create_user(db, body, args.action)
            except ValidationError:
                raise SystemExit("Tên, email hoặc mật khẩu không hợp lệ")
            except IntegrityError:
                raise SystemExit("Trùng tài khoản")
        db.commit()
        print("Đã lưu.")


if __name__ == "__main__":
    main()
