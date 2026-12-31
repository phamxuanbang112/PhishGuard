"""Docker-only smoke test on a NEW lab. No live feeds or target visits."""
import fcntl
from pathlib import Path
from tempfile import TemporaryDirectory
import httpx
from app import feeds
from app.services import reputation as rep

A, B = "https://v2.test/a", "https://v2.test/b"
HEADER = "phish_id,url,phish_detail_url,submission_time,verified,verification_time,online,target\n"


def scan(url, source, expected):
    with httpx.Client(base_url="http://api:8000", headers={"Origin":"http://localhost:3000"},
                      trust_env=False, timeout=12) as client:
        r = client.post("/check", json={"original_url":url})
        r.raise_for_status()
        result = r.json()
        cid = result["check_id"]
        current = client.get("/session").raise_for_status().json()["data"]
        def row(table):
            return next(x for x in current[table] if x["check_id"] == cid)
        actual = row("url_features")["feature_values"][source]
        risk = row("prediction_results")["risk_level"]
        if actual != expected or (expected == "hit" and risk != "dangerous"):
            raise SystemExit(f"FAIL {source} expected={expected} actual={actual} risk={risk}")
        print("PASS", cid, source, actual, risk)


def main():
    targets = [rep.ROOT/(s+ext) for s in feeds.PERIOD for ext in (".idx",".json")]
    with (rep.ROOT/".writer").open("a") as lock, TemporaryDirectory() as temp:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if any(feeds.enabled(s) for s in feeds.PERIOD) or any(p.exists() for p in targets):
            raise SystemExit("SKIP: run only on a fresh V2 lab before enabling or importing feeds.")
        feeds.INBOX = Path(temp)
        txt = feeds.INBOX/"openphish.txt"
        csv = feeds.INBOX/"online-valid.csv"
        try:
            txt.write_text(A)
            csv.write_text(HEADER)
            feeds.update("openphish",True)
            feeds.update("phishtank",True)
            scan(A,"openphish","hit")
            scan(B,"phishtank","empty")
            csv.write_text(HEADER+"1,"+B+",,,yes,,yes,Demo\n")
            feeds.update("phishtank",True)
            scan(B,"phishtank","hit")
            csv.write_text(HEADER)
            feeds.update("phishtank",True)
            scan(B,"phishtank","hit")
            print("PASS V2: offline fixtures, empty CSV, fallback and database session")
        finally:
            for p in targets:
                p.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
