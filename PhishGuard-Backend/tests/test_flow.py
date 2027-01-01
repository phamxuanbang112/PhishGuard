import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import pytest, httpx
from fastapi.testclient import TestClient
from sqlalchemy import update, select
from app.config import cfg
from app.main import app
from app.database import engine
from app.models import sessions, users, url_features
from app.security import buckets, cookie, digest
from app.services.features import extract, normalize
from app.services.predict import classify, predict, rules
from scripts.verify_live import credentials, admin, ORIGIN, RISK


@pytest.fixture(autouse=True)
def reset():
    buckets.clear()


def client():
    return TestClient(
        app, headers={"Origin": ORIGIN, "Content-Type": "application/json"}
    )


def post(c, path, code=200, **body):
    r = c.post("/" + path, json=body or None)
    assert r.status_code == code, (path, r.status_code)
    assert r.headers["cache-control"] == "no-store"
    assert not any(
        k in r.text for k in ("password_hash", "model_path", "guest_hash", "token_hash")
    )
    return r.json()


def state(c):
    return c.get("/session").json()["data"]


def user():
    c = client()
    info = credentials()
    assert not post(c, "register", **info, full_name="QA")["data"]["current"]
    post(c, "login", **info)
    return c, info


def manager():
    c = client()
    post(c, "login", **admin())
    return c


def test_auth():
    c = client()
    info = credentials()
    r = c.get("/session")
    assert "HttpOnly" in r.headers["set-cookie"] and not any(r.json()["data"].values())
    old = c.cookies[cookie]
    assert info["password"] not in json.dumps(
        post(c, "register", 422, **info, role="admin", full_name="Test")
    )
    post(c, "register", **info, full_name="Test")
    post(
        c, "register", 409, **{**info, "email": info["email"].upper()}, full_name="Test"
    )
    post(c, "login", 401, email=info["email"], password="wrong")
    post(c, "login", **info)
    assert old != c.cookies[cookie]
    with engine.connect() as db:
        assert db.scalar(
            select(users.c.password_hash).where(users.c.email == info["email"])
        ).startswith("$argon2id$")
    old = c.cookies[cookie]
    assert post(c, "logout")["data"]["current"] is None
    assert old != c.cookies[cookie]
    with engine.connect() as db:
        assert (
            db.scalar(
                select(sessions.c.token_hash).where(
                    sessions.c.token_hash == digest(old)
                )
            )
            is None
        )


def test_guests():
    c, b = client(), client()
    first = post(c, "check", original_url=RISK)["check_id"]
    assert not any(state(b).values())
    post(b, "check", original_url=RISK)
    assert [i["check_id"] for i in state(c)["url_checks"]] == [first]
    post(c, "report", 401, check_id=first, reason="test")
    info = credentials()
    post(c, "register", **info, full_name="QA")
    assert not post(c, "login", **info)["data"]["url_checks"]
    with engine.begin() as db:
        db.execute(
            update(sessions)
            .where(sessions.c.token_hash == digest(c.cookies[cookie]))
            .values(expires_at=datetime(2000, 1, 1, tzinfo=timezone.utc))
        )
    assert state(c)["current"] is None


def test_scope_and_admin():
    a, info = user()
    b, _ = user()
    uid = state(a)["current"]
    d = post(a, "check", original_url=RISK)
    cid = d["check_id"]
    alert = d["data"]["alerts"][0]["alert_id"]
    assert d["data"]["alerts"][0]["severity"] == "critical"
    pred = d["data"]["prediction_results"]
    assert pred[0]["shap_explanation"] is None
    assert (
        not state(b)["url_checks"]
        and len(state(b)["users"]) == 1
        and not state(b)["alerts"]
    )
    post(b, "report", 404, check_id=cid, reason="QA")
    post(b, "read", 404, alert_id=alert)
    for _ in range(2):
        assert post(a, "read", alert_id=alert)["data"]["alerts"][0]["is_read"]
    rep = post(a, "report", check_id=cid, reason="QA")["data"]["phishing_reports"][0]
    assert rep["reviewed_at"] is None
    post(a, "report", 409, check_id=cid, reason="QA")
    review = dict(report_id=rep["report_id"], status="approved")
    post(b, "review", 403, **review)
    post(b, "account", 403, user_id=uid, is_active=False)
    m, n = manager(), manager()
    post(m, "account", 403, user_id=state(m)["current"], is_active=False)
    with ThreadPoolExecutor(2) as pool:
        assert sorted(
            pool.map(lambda cl: cl.post("/review", json=review).status_code, [m, n])
        ) == [200, 409]
    post(m, "review", 409, **review)
    assert (
        state(a)["phishing_reports"][0]["reviewed_at"]
        and state(a)["prediction_results"] == pred
    )
    post(m, "account", user_id=uid, is_active=False)
    post(client(), "login", 403, **info)
    post(m, "account", user_id=uid, is_active=True)
    assert state(a)["current"] is None
    post(a, "login", **info)
    assert len(state(a)["url_checks"]) == 1


def test_origin():
    c = client()
    for origin, expected in [(ORIGIN, 200), ("https://other.test", 400)]:
        r = c.options(
            "/check",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type",
            },
        )
        assert r.status_code == expected
        if expected == 200:
            assert (
                r.headers["access-control-allow-origin"] == ORIGIN
                and r.headers["access-control-allow-credentials"] == "true"
            )
    assert c.post("/logout", headers={"Origin": "null"}).status_code == 403
    assert TestClient(app).post("/logout").status_code == 403
    assert c.post("/logout", headers={"Content-Type": "text/plain"}).status_code == 422


@pytest.mark.parametrize(
    "url",
    [
        "",
        "ftp://bad.test",
        "https:///a",
        "https://name:pass@a.test",
        "https://a.test:65536",
        "https://a.test:a",
        "https://a.test/a b",
        "https://a.test\\bad",
        "https://a.test/" + "x" * 4096,
        "http://[::1]bad",
        "https://a.test:",
    ],
)
def test_invalid(url):
    post(client(), "check", 422, original_url=url)


def test_features():
    url, h = normalize("HTTPS://x.a.test:443/Path1?x=2#hide")
    assert (url, h) == ("https://x.a.test/Path1?x=2", "x.a.test")
    f = extract(url)
    assert (
        f["subdomain_count"] == 1 and f["digit_count"] == 2 and f["query_length"] == 3
    )
    assert rules(f).score == 0 and rules(extract(RISK)).score == 0.80
    a, _ = user()
    d = post(a, "check", original_url="https://a.test/login/verify")["data"]
    assert d["alerts"][0]["severity"] == "warning"
    assert d["prediction_results"][0]["predicted_label"] == "legitimate"
    with engine.begin() as db:
        db.execute(
            update(url_features)
            .where(url_features.c.check_id == int(d["url_checks"][0]["check_id"]))
            .values(feature_values={"nested": {"password_hash": "secret"}})
        )
    assert "secret" not in json.dumps(state(a))


@pytest.mark.parametrize(
    "score,label,risk",
    [
        (0.299999, "legitimate", "safe"),
        (0.30, "legitimate", "suspicious"),
        (0.499999, "legitimate", "suspicious"),
        (0.5, "phishing", "suspicious"),
        (0.699999, "phishing", "suspicious"),
        (0.70, "phishing", "dangerous"),
    ],
)
def test_thresholds(score, label, risk):
    assert classify(score) == (label, risk)


@pytest.mark.parametrize("mode", ["timeout", "wrong", "ok", "503", "nan"])
def test_ai(monkeypatch, mode):
    monkeypatch.setattr(cfg, "prediction_mode", "ai")

    def handle(req):
        assert str(req.url) == cfg.ai_url and list(
            json.loads(req.content)["features"]
        ) == list(extract(RISK))
        if mode == "timeout":
            raise httpx.ReadTimeout("timeout")
        if mode == "nan":
            return httpx.Response(200, content=b'{"score":NaN}')
        return httpx.Response(
            503 if mode == "503" else 200,
            json=dict(
                algorithm="XGBoost",
                version="test",
                feature_version="lex-v1",
                positive_class="phishing",
                score=2 if mode == "wrong" else 0.76,
                shap=[{"label": "IP", "value": 0.23}],
            ),
        )

    monkeypatch.setattr(
        "app.services.checks.predict",
        lambda url, f: predict(url, f, httpx.MockTransport(handle)),
    )
    d = post(client(), "check", original_url=RISK)["data"]
    if mode == "ok":
        assert d["prediction_results"][0]["shap_explanation"][0]["value"] == 0.23
    else:
        assert not d["prediction_results"] and d["url_checks"][0]["status"] == "failed"


def test_limits():
    c = client()
    for _ in range(12):
        post(c, "login", 401, **credentials())
    post(c, "login", 429, **credentials())


def test_parallel_reports_and_reject():
    a, info = user()
    b = client()
    post(b, "login", **info)
    cid = post(a, "check", original_url="https://a.test")["check_id"]
    with ThreadPoolExecutor(2) as pool:
        codes = pool.map(
            lambda c: (
                c.post("/report", json=dict(check_id=cid, reason="QA")).status_code
            ),
            [a, b],
        )
        assert sorted(codes) == [200, 409]
    rid = state(a)["phishing_reports"][0]["report_id"]
    post(manager(), "review", report_id=rid, status="rejected")
    assert state(a)["phishing_reports"][0]["status"] == "rejected"


def test_custom_thresholds(monkeypatch):
    monkeypatch.setattr(cfg, "binary", 0.30)
    monkeypatch.setattr(cfg, "low", 0.10)
    monkeypatch.setattr(cfg, "high", 0.30)
    row = post(client(), "check", original_url="https://a.test/login/verify")["data"][
        "prediction_results"
    ][0]
    assert row["predicted_label"] == "phishing" and row["risk_level"] == "dangerous"
    assert [
        row[k] for k in ("threshold_used", "risk_threshold_low", "risk_threshold_high")
    ] == [0.30, 0.10, 0.30]


def test_metadata_and_cookie():
    c = client()
    result = post(c, "check", original_url="https://a.test")
    d = result["data"]
    assert set(d) == {
        "current",
        "users",
        "url_checks",
        "url_features",
        "prediction_results",
        "phishing_reports",
        "alerts",
        "model_versions",
    }
    assert d["current"] is None and d["url_checks"][0]["user_id"] is None
    assert d["model_versions"][0]["accuracy"] is None
    assert d["url_checks"][0]["check_id"] == result["check_id"]
    assert isinstance(result["check_id"], str)
    with engine.connect() as db:
        assert db.scalar(
            select(sessions.c.token_hash).where(
                sessions.c.token_hash == digest(c.cookies[cookie])
            )
        ) == digest(c.cookies[cookie])


def test_verified_overrides_rules(tmp_path, monkeypatch):
    from app.services import reputation
    monkeypatch.setattr(reputation, "ROOT", tmp_path)
    (tmp_path / "verified.txt").write_text("https://demo.test/a")
    a, _ = user()
    data = post(a, "check", original_url="https://demo.test/a")["data"]
    row = data["prediction_results"][0]
    assert float(row["phishing_probability"]) == 0
    assert row["risk_level"] == "dangerous"
    assert data["alerts"][0]["severity"] == "critical"
    assert state(a)["url_features"][0]["feature_values"]["team"] == "hit"


def test_admin_sources_permissions():
    assert client().get("/admin/sources").status_code == 401
    c, _ = user()
    assert c.get("/admin/sources").status_code == 403
    result = manager().get("/admin/sources")
    assert result.status_code == 200
    assert {r["source"] for r in result.json()["sources"]} == {"team","openphish","phishtank"}


def test_openphish_result(tmp_path, monkeypatch):
    from app.services import reputation
    from app import feeds
    monkeypatch.setattr(reputation, "ROOT", tmp_path)
    path = tmp_path/"openphish.txt"
    path.write_text("https://demo.test/a")
    assert feeds.publish("openphish", path) == "ready"
    data = post(client(), "check", original_url="https://demo.test/a")["data"]
    assert data["url_features"][0]["feature_values"]["openphish"] == "hit"
    assert data["prediction_results"][0]["risk_level"] == "dangerous"


def test_online_ownership_and_consent(monkeypatch):
    from app.services import online
    calls = []
    def fake(url,names):
        calls.append((url,names))
        return {"google":{"state":"hit"}}
    monkeypatch.setattr(online,"lookup",fake)
    a, _ = user()
    b, _ = user()
    cid = post(a, "check", original_url="https://example.org/docs")["check_id"]
    body = dict(check_id=cid,google=True,consent=True)
    post(client(),"check/online",401,**body)
    post(b,"check/online",404,**body)
    post(a,"check/online",422,**dict(body,consent=False))
    post(a,"check/online",422,**dict(body,google=False))
    assert not calls
    before = state(a)["prediction_results"]
    assert post(a,"check/online",**body)["google"]["state"]=="hit"
    assert calls==[("https://example.org/docs",["google"])]
    assert state(a)["prediction_results"]==before
