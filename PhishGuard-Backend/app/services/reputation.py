"""Offline reputation lookup. Only a trusted worker can publish external snapshots."""
import csv
import json
import time
from hashlib import sha256
from pathlib import Path
from threading import Lock
from fastapi import HTTPException
from app.services.features import normalize

DEFAULT_ROOT = Path("/opt/phishguard-feeds")
ROOT = DEFAULT_ROOT
FILES = {"team": ("verified.txt", 7*86400), "phishtank": ("online-valid.csv", 86400),
         "openphish": ("openphish.txt", 36*3600)}
STATES = ("hit", "miss", "missing", "empty", "invalid", "expired", "partial", "unavailable")
MAX_BYTES = 128*1024**2
_cache = {}
_lock = Lock()


def key(url):
    return sha256(url.encode()).digest()


def parse(path, source):
    entries = set()
    skipped = 0
    if path.stat().st_size > MAX_BYTES:
        return entries, "invalid", 0
    if not path.stat().st_size:
        return entries, "empty", 0
    try:
        with path.open(encoding="utf-8-sig", newline="") as stream:
            if source == "phishtank":
                reader = csv.DictReader(stream, strict=True)
                if not {"url", "verified", "online"} <= set(reader.fieldnames or []):
                    raise ValueError
                rows = (row.get("url") if row.get("verified") == "yes"
                        and row.get("online") == "yes" else None for row in reader)
            else:
                rows = (line.strip() for line in stream if line.strip())
            for raw in rows:
                if not raw or len(raw) > 8192:
                    skipped += 1
                    continue
                try:
                    entries.add(key(normalize(raw)[0]))
                except HTTPException:
                    skipped += 1
                if len(entries) > 500000:
                    raise ValueError
    except (ValueError, csv.Error):
        return set(), "invalid", skipped
    if not entries:
        return entries, "invalid" if skipped else "empty", skipped
    return entries, "partial" if skipped else "ready", skipped


def metadata(name):
    try:
        obj = json.loads((ROOT / (name+".json")).read_text())
        return obj if isinstance(obj, dict) else {}
    except (ValueError, OSError):
        return {}


def read_index(path):
    with path.open("rb") as f:
        header = json.loads(f.readline(1024))
        blob = f.read(16000001)
    if not blob or len(blob) > 16000000 or len(blob) != 32*header["count"]:
        raise ValueError
    if sha256(blob).hexdigest() != header["checksum"]:
        raise ValueError
    return {blob[i:i+32] for i in range(0,len(blob),32)}, header["state"], header["stamp"]


def snapshot(source):
    name, ttl = FILES[source]
    inbox = Path("/inbox") if ROOT == DEFAULT_ROOT else ROOT
    path = inbox / name if source == "team" else ROOT / (source+".idx")
    try:
        with _lock:
            s = path.stat()
            stamp = (path, s.st_ino, s.st_mtime_ns, s.st_ctime_ns, s.st_size)
            if source not in _cache or _cache[source][0] != stamp:
                if source == "team":
                    entries, state, _ = parse(path, source)
                    data = entries, state, s.st_mtime
                else:
                    data = read_index(path)
                _cache[source] = (stamp, data)
            entries, state, at = _cache[source][1]
            age = time.time() - at
            if age < -300:
                return set(), "invalid", None
            return entries, "expired" if age > ttl else state, at
    except FileNotFoundError:
        return set(), "missing", None
    except (OSError, ValueError, KeyError, TypeError):
        return set(), "invalid", None


def lookup_sources(normalized):
    digest = key(normalized)
    results = {}
    for source in FILES:
        entries, state, _ = snapshot(source)
        if state in ("ready", "partial"):
            state = "hit" if digest in entries else ("miss" if state == "ready" else state)
        elif state == "missing" and source != "team":
            outcome = metadata(source).get("outcome")
            if outcome in ("invalid", "empty", "expired"):
                state = outcome
            elif outcome in ("network", "http", "rejected", "io", "config"):
                state = "unavailable"
        results[source] = state
    return results


def final_risk(base, sources):
    return "dangerous" if "hit" in sources.values() else base


def status():
    rows = []
    schedule = metadata("schedule")
    for source, (_, ttl) in FILES.items():
        entries, state, stamp = snapshot(source)
        last = metadata(source)
        rows.append(dict(source=source, state=state, count=len(entries), updated=stamp,
                         expires=stamp+ttl if stamp else None, attempt=last.get("attempt"),
                         outcome=last.get("outcome"), code=last.get("code"),
                         next_run=schedule.get(source)))
    return {"worker": schedule.get("heartbeat"), "sources": rows}


if __name__ == "__main__":
    for item in status()["sources"]:
        print(item["source"], item["state"], item["count"], "last:", item["outcome"] or "-")
