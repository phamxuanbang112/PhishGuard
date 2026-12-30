"""Chạy trên TEST_DATABASE_URL riêng, tự mở server và kiểm tra adapter thật."""

import os, sys, subprocess, tempfile, time, secrets, json, socket
from pathlib import Path
from contextlib import contextmanager
from dotenv import dotenv_values

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
FRONT = ROOT.parent / "PhishGuard-Frontend"
ORIGIN = "http://localhost:3000"
RISK = "http://192.0.2.1/login/verify"


def test_env():
    from sqlalchemy.engine import make_url
    env = {**dotenv_values(ROOT / ".env"), **os.environ}
    url = env["TEST_DATABASE_URL"]
    db = make_url(url).database
    if (
        not db
        or not db.endswith("_test")
        or db == make_url(env["DATABASE_URL"]).database
    ):
        raise RuntimeError("Cần DB riêng có đuôi _test")
    os.environ.update(
        DATABASE_URL=url,
        PREDICTION_MODE="rules",
        ORIGINS=ORIGIN,
        COOKIE_SECURE="false",
        LOW="0.30",
        HIGH="0.70",
        BINARY="0.50",
    )
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"], check=True, cwd=ROOT
    )


def credentials():
    return dict(
        email=secrets.token_hex(8) + "@example.test", password=secrets.token_urlsafe(18)
    )


def admin():
    from app.database import engine
    from app.routers.auth import create_user
    from app.schemas import Register
    from sqlalchemy.orm import Session

    info = credentials()
    with Session(engine) as db:
        create_user(db, Register(**info, full_name="Admin QA"), "admin")
        db.commit()
    return info


def _serve(port, ready):
    import uvicorn

    # Giữ nguyên socket từ lúc hệ điều hành chọn cổng tới lúc Uvicorn chạy.
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", port))
        actual = sock.getsockname()[1]
        config = uvicorn.Config("app.main:app", host="127.0.0.1",
                                port=actual, access_log=False)
        tmp = ready.with_suffix(".tmp")
        tmp.write_text(str(actual), encoding="ascii")
        tmp.replace(ready)
        uvicorn.Server(config).run(sockets=[sock])


@contextmanager
def server(port, mode="rules"):
    with tempfile.TemporaryDirectory() as folder:
        ready = Path(folder) / "port.txt"
        proc = subprocess.Popen(
            [sys.executable, str(Path(__file__).resolve()), "--serve", str(port), str(ready)],
            cwd=ROOT,
            env={
                **os.environ,
                "PREDICTION_MODE": mode,
                "AI_URL": "http://127.0.0.1:8001/predict",
            },
        )
        try:
            with httpx.Client(trust_env=False, timeout=1) as client:
                for _ in range(200):
                    if proc.poll() is not None:
                        raise RuntimeError("Không mở được API thử nghiệm")
                    if ready.exists():
                        actual = int(ready.read_text(encoding="ascii"))
                        base = f"http://127.0.0.1:{actual}"
                        try:
                            if client.get(base + "/openapi.json").is_success:
                                break
                        except httpx.HTTPError:
                            pass
                    time.sleep(0.1)
                else:
                    raise TimeoutError("API thử nghiệm chưa sẵn sàng")
            yield base
        finally:
            if proc.poll() is None:
                proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


def verify(c, action, body=None):
    res = c.get("/session") if action == "session" else c.post("/" + action, json=body)
    res.raise_for_status()
    data = res.json()
    assert all(
        key not in res.text
        for key in ["password_hash", "model_path", "guest_hash", "token_hash"]
    )
    # Bản sao cục bộ, chỉ giữ cấu trúc. Không ghi header, cookie, query, tên, email hay lý do.
    # Kiểm tra chính phản hồi gốc qua stdin trước khi ẩn trường riêng tư.
    subprocess.run(
        [
            "node",
            "--experimental-strip-types",
            "--input-type=module",
            "-e",
            "import { parseResponse } from './lib/adapter.ts'; import fs from 'node:fs'; parseResponse(JSON.parse(fs.readFileSync(0,'utf8')),process.argv[1]);",
            action,
        ],
        cwd=FRONT,
        input=res.content,
        check=True,
    )
    public = json.loads(res.content)
    for u in public["data"]["users"]:
        u.update(full_name="QA", email="qa@example.test")
    for row in public["data"]["url_checks"]:
        row.update(
            original_url="https://qa.test",
            normalized_url="https://qa.test/",
            domain="qa.test",
        )
    for row in public["data"]["phishing_reports"]:
        row["reason"] = "QA"
    for row in public["data"]["alerts"]:
        row["message"] = "QA"
    with tempfile.TemporaryDirectory() as folder:
        file = Path(folder) / "response.json"
        file.write_text(json.dumps(public), encoding="utf8")
        subprocess.run(
            [
                "node",
                "--experimental-strip-types",
                "backend/verify.mjs",
                action,
                str(file),
            ],
            check=True,
            cwd=FRONT,
        )
    return data


def main():
    test_env()
    person = credentials()
    manager = admin()
    with httpx.Client(
        headers={"Origin": ORIGIN, "Content-Type": "application/json"},
        trust_env=False,
    ) as c:
        with server(0) as base:
            c.base_url = base
            verify(c, "session")
            verify(c, "register", dict(**person, full_name="QA"))
            uid = verify(c, "login", person)["data"]["current"]
            cid = verify(c, "check", {"original_url": RISK})["check_id"]
            second = verify(c, "check", {"original_url": "https://example.test"})[
                "data"
            ]
            assert len(second["url_checks"]) == 2
        with server(0) as base:
            c.base_url = base
            d = verify(c, "session")["data"]
            assert d["current"] == uid and len(d["url_checks"]) == 2
            verify(c, "read", dict(alert_id=d["alerts"][0]["alert_id"]))
            rid = verify(c, "report", dict(check_id=cid, reason="QA"))["data"][
                "phishing_reports"
            ][0]["report_id"]
            verify(c, "logout")
            verify(c, "login", manager)
            verify(c, "review", dict(report_id=rid, status="approved"))
            verify(c, "account", dict(user_id=uid, is_active=False))
            verify(c, "logout")
        print("PASS 9 API + restart")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "--serve":
        _serve(int(sys.argv[2]), Path(sys.argv[3]))
    else:
        main()
