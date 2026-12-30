"""D có thể thay extract khi đã chốt phiên bản đặc trưng."""

from urllib.parse import urlsplit, urlunsplit
from ipaddress import ip_address
import re
from fastapi import HTTPException

VERSION = "lex-v1"
WORDS = ("login", "verify", "update", "account", "secure", "bank", "pay")
SUSPICIOUS = ("login", "verify", "update", "secure", "password", "otp")
SUFFIXES = {"com.vn", "edu.vn", "gov.vn", "net.vn", "co.uk", "com.au", "co.jp"}


def normalize(raw):
    try:
        if re.search(r"[\s\\\x00-\x1f\x7f]", raw):
            raise ValueError()
        u = urlsplit(raw)
        if (
            u.scheme not in ("http", "https")
            or not u.hostname
            or "@" in u.netloc
            or u.netloc.endswith(":")
            or u.port == 0
        ):
            raise ValueError()
        host = u.hostname.encode("idna").decode().lower().rstrip(".")
        if not host or len(host) > 255 or "%" in host:
            raise ValueError()
        try:
            ip = ip_address(host)
        except ValueError:
            ip = None
            if (
                not all(
                    re.fullmatch(r"[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?", part)
                    for part in host.split(".")
                )
                or host.split(".")[-1].isdigit()
            ):
                raise ValueError()
        net = f"[{ip}]" if ip and ip.version == 6 else host
        if "[" in u.netloc and not re.fullmatch(r"\[[^\]]+\](?::[0-9]+)?", u.netloc):
            raise ValueError()
        if u.port and (u.scheme, u.port) not in (("https", 443), ("http", 80)):
            net += f":{u.port}"
        return urlunsplit((u.scheme, net, u.path or "/", u.query, "")), host
    except ValueError:
        raise HTTPException(422, "URL không hợp lệ")


def extract(url):
    u = urlsplit(url)
    h = u.hostname
    try:
        ip_address(h)
        ip = True
    except ValueError:
        ip = False
    parts = h.split(".")
    suffix = 2 if ".".join(parts[-2:]) in SUFFIXES else 1
    digits = sum(x in "0123456789" for x in url)
    lower = url.lower()
    bad = sum(w in lower for w in SUSPICIOUS)
    return dict(
        url_length=len(url),
        domain_length=len(h),
        path_length=len(u.path),
        query_length=len(u.query),
        dot_count=url.count("."),
        hyphen_count=url.count("-"),
        underscore_count=url.count("_"),
        at_symbol_count=url.count("@"),
        slash_count=url.count("/"),
        digit_count=digits,
        digit_ratio=round(digits / len(url), 6),
        subdomain_count=0 if ip else max(0, len(parts) - 1 - suffix),
        domain_hyphen_count=h.count("-"),
        has_ip=ip,
        has_at_symbol="@" in url,
        keyword_count=sum(w in lower for w in WORDS),
        suspicious_keyword_count=bad,
        has_suspicious_keyword=bad > 0,
        has_https=u.scheme == "https",
    )
