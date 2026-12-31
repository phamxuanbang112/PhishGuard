"""Single-writer feed worker. Never requests any submitted or listed URL."""
import argparse
import json
import os
import re
import tempfile
import time
from hashlib import sha256
from pathlib import Path
import httpx
from app.services import reputation as rep

INBOX = Path("/inbox")
PERIOD = {"openphish": 43200, "phishtank": 3600}
OPEN = "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt"


def atomic(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        except BaseException:
            tmp.unlink(missing_ok=True)
            raise
    try:
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def save(name, value):
    atomic(rep.ROOT / (name+".json"), json.dumps(value).encode())


def enabled(source):
    if source == "openphish":
        return os.getenv("OPENPHISH_ENABLED") == "true"
    return bool(os.getenv("PHISHTANK_KEY"))


def download(source, path):
    if not enabled(source):
        return "config", None
    url = OPEN
    headers = {"User-Agent": "PhishGuard-University-Lab/2.0"}
    if source == "phishtank":
        token = os.getenv("PHISHTANK_KEY", "")
        user = os.getenv("PHISHTANK_USER", "")
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,160}", token) or not re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", user):
            return "config", None
        url = "https://phishtank.org/data/"+token+"/online-valid.csv"
        headers["User-Agent"] = "phishtank/"+user
    start = time.monotonic()
    with httpx.stream("GET", url, headers=headers, timeout=20, trust_env=False,
                      follow_redirects=False) as response:
        if response.status_code != 200:
            return "http", response.status_code
        if "html" in response.headers.get("content-type","").lower():
            return "invalid", None
        with path.open("wb") as out:
            for chunk in response.iter_bytes(65536):
                if time.monotonic()-start > 120:
                    return "network", None
                if out.tell()+len(chunk) > rep.MAX_BYTES:
                    return "invalid", None
                out.write(chunk)
    return None, None


def publish(source, path):
    stamp = path.stat().st_mtime
    entries, state, skipped = rep.parse(path, source)
    if state not in ("ready", "partial"):
        return state
    age = time.time()-stamp
    if age > rep.FILES[source][1]:
        return "expired"
    if age < -300:
        return "invalid"
    old, _, _ = rep.snapshot(source)
    if skipped > len(entries)/4 or (len(old) >= 20 and len(entries)*2 < len(old)):
        return "rejected"
    blob = b"".join(sorted(entries))
    header = json.dumps(dict(state=state, count=len(entries), stamp=stamp,
                             checksum=sha256(blob).hexdigest())).encode()
    atomic(rep.ROOT / (source+".idx"), header+b"\n"+blob)
    return state


def update(source, manual=False):
    code = None
    try:
        if manual:
            state = publish(source, INBOX / rep.FILES[source][0])
        else:
            with tempfile.TemporaryDirectory() as tmp:
                path = Path(tmp)/"candidate"
                state, code = download(source, path)
                if not state:
                    state = publish(source, path)
    except httpx.HTTPError:
        state = "network"
    except FileNotFoundError:
        state = "missing"
    except OSError:
        state = "io"
    save(source, dict(attempt=time.time(), outcome=state, code=code))
    print(source, state, code or "", flush=True)
    return state


def run(action, source=None):
    import fcntl  # worker runs in Linux container
    with (rep.ROOT/".writer").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if action == "import":
            return update(source, True)
        if action == "clear":
            for suffix in (".idx", ".json"):
                (rep.ROOT/(source+suffix)).unlink(missing_ok=True)
            return "cleared"
        schedule = {}
        for name, period in PERIOD.items():
            if not enabled(name):
                continue
            due = rep.metadata(name).get("attempt", 0)+period
            if due <= time.time():
                update(name)
                due = time.time()+period
            schedule[name] = due
        save("schedule", dict(heartbeat=time.time(), **schedule))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["serve","import","clear","tick"])
    parser.add_argument("source", nargs="?", choices=list(PERIOD))
    args = parser.parse_args()
    if args.action in ("import","clear"):
        if not args.source:
            parser.error("source required")
        result = run(args.action, args.source)
        if result not in ("ready","partial","cleared"):
            raise SystemExit(1)
    else:
        while True:
            run("tick")
            if args.action == "tick":
                break
            time.sleep(60)


if __name__ == "__main__":
    main()
