"""Opt-in reputation lookups for the single-process Docker lab. Never visit the target."""
import base64
import hashlib
import os
import re
import time
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from ipaddress import ip_address
from threading import Lock
from urllib.parse import unquote, urlsplit

import httpx

KEYS = {"google": "GOOGLE_SAFE_BROWSING_KEY", "vt": "VIRUSTOTAL_API_KEY"}
LIMITS = {"google": (20, 1000), "vt": (4, 500)}
POOL = ThreadPoolExecutor(max_workers=6)


def eligible(url):
    u = urlsplit(url)
    host = u.hostname or ""
    if u.scheme not in ("http", "https") or u.query or u.fragment or u.username is not None:
        return False
    if u.port or len(url) > 2048 or "." not in host or host.split(".")[-1] in {
        "localhost","internal","local","lan","home","invalid","onion","test","example","arpa","corp"
    }:
        return False
    try:
        ip_address(host)
        return False
    except ValueError:
        pass
    return not re.search(r"(?i)(?:token|password|reset|secret|session|invite|oauth|magiclink|@|[?#]|[a-z0-9_-]{32,})", unquote(u.path))


def parse_google(body):
    threats = body.get("threats", [])
    duration = body["cacheDuration"]
    if not isinstance(threats, list) or not re.fullmatch(r"[0-9]{1,12}(?:\.[0-9]{1,9})?s",duration):
        raise ValueError()
    for t in threats:
        types = t["threatTypes"]
        if not types or not isinstance(types,list) or not all(isinstance(i,str) and i for i in types):
            raise ValueError()
    return {"state":"hit" if threats else "miss"}, float(duration[:-1])


def parse_vt(body):
    data = body["data"]
    a = data["attributes"]
    stats = a["last_analysis_stats"]
    when = a["last_analysis_date"]
    if data["type"] != "url" or type(when) is not int or not 0 < when <= time.time()+300:
        raise ValueError()
    if not isinstance(stats,dict) or not all(type(x) is int and 0 <= x <= 10000 for x in stats.values()):
        raise ValueError()
    m, s = stats["malicious"], stats["suspicious"]
    total = sum(stats.values())
    state = ("unknown" if not total or total == stats.get("timeout",0) else
             "stale" if time.time()-when > 30*86400 else
             "hit" if m >= 2 else "review" if m+s else "miss")
    return dict(state=state, malicious=m, suspicious=s, total=total, analyzed=when), 600


def fetch(provider, url, secret, transport=None):
    with httpx.Client(timeout=4, follow_redirects=False, trust_env=False, transport=transport) as client:
        if provider == "google":
            response = client.get("https://safebrowsing.googleapis.com/v5/urls:search",
                                  params={"urls":url},headers={"X-Goog-Api-Key":secret})
        else:
            ident = base64.urlsafe_b64encode(url.encode()).decode().rstrip("=")
            response = client.get("https://www.virustotal.com/api/v3/urls/"+ident,
                                  headers={"x-apikey":secret})
        code = response.status_code
        if code == 404 and provider == "vt":
            return {"state":"unknown"}, 300
        if code != 200:
            return {"state":{401:"auth",403:"auth",429:"quota"}.get(code,"error")}, 0
        return (parse_google if provider=="google" else parse_vt)(response.json())


class Provider:
    def __init__(self, name):
        self.name = name
        self.lock = Lock()
        self.calls = deque()
        self.cache = {}
        self.blocked = 0

    def stats(self):
        with self.lock:
            return dict(enabled=bool(os.getenv(KEYS[self.name],"").strip()),
                        today=sum(t>time.monotonic()-86400 for t in self.calls),
                        daily_limit=LIMITS[self.name][1])

    def query(self,url):
        secret = os.getenv(KEYS[self.name],"").strip()
        if not secret:
            return {"state":"off"}
        if not eligible(url):
            return {"state":"private"}
        digest = hashlib.sha256(url.encode()).digest()
        if not self.lock.acquire(timeout=0.15):
            return {"state":"busy"}
        try:
            now = time.monotonic()
            self.cache = {k:v for k,v in self.cache.items() if v[0]>now}
            if digest in self.cache:
                expires, valid, result = self.cache[digest]
                if valid <= now:
                    return {"state":"stale"}
                return dict(result, cached=True, seconds=int(valid-now))
            while self.calls and self.calls[0] <= now-86400:
                self.calls.popleft()
            minute, day = LIMITS[self.name]
            if now < self.blocked or len(self.calls)>=day or sum(t>now-60 for t in self.calls)>=minute:
                return {"state":"quota"}
            if len(self.cache) >= 4096:
                return {"state":"busy"}
            self.calls.append(now)
            try:
                result, ttl = fetch(self.name,url,secret)
            except httpx.TimeoutException:
                return {"state":"timeout"}
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError, RecursionError):
                return {"state":"error"}
            at = time.monotonic()
            if result["state"] == "quota":
                self.blocked = at+60
            if ttl > 0:
                valid = min(ttl,1800) if self.name=="google" else ttl
                self.cache[digest] = at+ttl, at+valid, result
                return dict(result, cached=False, seconds=int(valid))
            return {"state":"stale"} if result["state"] in ("hit","miss") else result
        finally:
            self.lock.release()


providers = {name:Provider(name) for name in KEYS}


def lookup(url, names):
    start = time.monotonic()
    futures = {n:POOL.submit(providers[n].query,url) for n in names}
    result = {}
    for name, task in futures.items():
        try:
            row = task.result(timeout=max(0, start+7-time.monotonic()))
        except TimeoutError:
            task.cancel()
            row = {"state":"timeout"}
        if "seconds" in row:
            row["seconds"] = max(0, row["seconds"]-int(time.monotonic()-start)-1)
            if not row["seconds"]:
                row = {"state":"stale"}
        result[name] = row
    return result
