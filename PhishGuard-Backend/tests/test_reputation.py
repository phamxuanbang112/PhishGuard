import json
import os
import time
import unittest
from tempfile import TemporaryDirectory
from pathlib import Path
from unittest.mock import patch
import httpx
from app import feeds
from app.services import reputation as rep
from app.services.features import normalize

HEADER = "phish_id,url,phish_detail_url,submission_time,verified,verification_time,online,target\n"
URL = "https://demo.test/a"


def check(url=URL):
    return rep.lookup_sources(normalize(url)[0])


class ReputationTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        for obj, field in ((rep, "ROOT"), (feeds, "INBOX")):
            root = patch.object(obj, field, self.folder)
            root.start()
            self.addCleanup(root.stop)
        self.csv = self.folder / "online-valid.csv"
        self.txt = self.folder / "openphish.txt"

    def test_missing(self):
        assert check() == dict.fromkeys(rep.FILES,"missing")

    def test_exact(self):
        (self.folder / "verified.txt").write_text("HTTPS://DEMO.test:443/a#frag")
        assert check()["team"] == "hit"
        for other in ["http://demo.test/a", "https://demo.test/b", "https://demo.test/a?x=2"]:
            assert check(other)["team"] == "miss"

    def test_verified_online(self):
        self.csv.write_text("url,verified,online\n"+URL+",yes,yes\n"+
                            "https://demo.test/b,no,yes\nhttps://demo.test/c,yes,no\n")
        values, state, skipped = rep.parse(self.csv,"phishtank")
        assert values == {rep.key(URL)} and state == "partial" and skipped == 2

    def test_reload_and_expiration(self):
        self.csv.write_text("wrong format")
        assert feeds.update("phishtank",True) == "invalid"
        self.csv.write_text("url,verified,online\n"+URL+",yes,yes\n")
        assert feeds.update("phishtank",True) == "ready"
        assert check()["phishtank"] == "hit"
        with patch("time.time",return_value=time.time()+90000):
            assert check()["phishtank"] == "expired"
        (self.folder/"phishtank.idx").unlink()
        assert check()["phishtank"] == "missing"

    def test_bad_rows(self):
        (self.folder / "verified.txt").write_bytes(b"\xff")
        self.csv.write_text("url,verified,online\ninvalid,yes,yes\n")
        assert feeds.update("phishtank",True) == "invalid"
        assert check()["team"] == check()["phishtank"] == "invalid"

    def test_priority(self):
        (self.folder / "verified.txt").write_text(URL)
        assert rep.final_risk("safe", check()) == "dangerous"
        for base in ("safe", "suspicious", "dangerous"):
            assert rep.final_risk(base, check("https://demo.test/b")) == base

    def test_87_bytes(self):
        self.csv.write_bytes(HEADER.encode())
        assert self.csv.stat().st_size == 87
        assert feeds.update("phishtank",True) == "empty"
        assert check()["phishtank"] == "empty"

    def test_atomic_preservation(self):
        self.txt.write_text(URL+"\n"+URL)
        assert feeds.update("openphish",True) == "ready"
        self.txt.write_text("")
        assert feeds.update("openphish",True) == "empty"
        assert check()["openphish"] == "hit"
        row = rep.status()["sources"][2]
        assert row["count"] == 1 and row["outcome"] == "empty"
        assert URL not in json.dumps(rep.status())
        assert URL.encode() not in (self.folder/"openphish.idx").read_bytes()

    def test_network_and_rate_limit(self):
        self.txt.write_text(URL)
        feeds.update("openphish",True)
        with patch.object(feeds,"download",side_effect=httpx.ReadTimeout("test")):
            assert feeds.update("openphish") == "network"
        assert check()["openphish"] == "hit"
        with patch.object(feeds,"download",return_value=("http",429)):
            assert feeds.update("openphish") == "http"
        assert rep.status()["sources"][2]["code"] == 429
        assert check()["openphish"] == "hit"

    def test_truncated(self):
        self.txt.write_text("\n".join(URL+str(i) for i in range(30)))
        feeds.update("openphish",True)
        self.txt.write_text(URL)
        assert feeds.update("openphish",True) == "rejected"
        assert check(URL+"1")["openphish"] == "hit"

    def test_corruption(self):
        self.txt.write_text(URL)
        feeds.update("openphish",True)
        (self.folder/"openphish.idx").write_bytes(b"broken")
        assert check()["openphish"] == "invalid"

    def test_stale_candidate(self):
        self.txt.write_text(URL)
        os.utime(self.txt,(1,1))
        assert feeds.update("openphish",True) == "expired"
        assert check()["openphish"] == "expired"

    @unittest.skipUnless(os.name=="posix","Linux worker")
    def test_schedule(self):
        with patch.dict(os.environ,{"OPENPHISH_ENABLED":"true","PHISHTANK_KEY":""}), \
             patch.object(feeds,"download",return_value=("network",None)) as d:
            feeds.run("tick")
            feeds.run("tick")
            assert d.call_count == 1 and rep.status()["worker"]
            assert check()["openphish"] == "unavailable"

    def test_download(self):
        from contextlib import contextmanager
        @contextmanager
        def mock_get(method,url,**kw):
            assert url == feeds.OPEN and not kw["follow_redirects"]
            yield httpx.Response(200,content=URL.encode())
        with patch.dict(os.environ,{"OPENPHISH_ENABLED":"true"}), patch.object(httpx,"stream",mock_get):
            assert feeds.update("openphish") == "ready"
            assert check()["openphish"] == "hit"

    def test_key_stays_out_of_status(self):
        from contextlib import contextmanager
        @contextmanager
        def mock_get(method,url,**kw):
            assert url == "https://phishtank.org/data/FAKE_KEY/online-valid.csv"
            assert kw["headers"]["User-Agent"] == "phishtank/student"
            yield httpx.Response(200,content=(HEADER+"1,"+URL+",,,yes,,yes,Example\n").encode())
        with patch.dict(os.environ,{"PHISHTANK_KEY":"FAKE_KEY","PHISHTANK_USER":"student"}), patch.object(httpx,"stream",mock_get):
            assert feeds.update("phishtank") == "ready"
            assert check()["phishtank"] == "hit"
            assert "FAKE_KEY" not in json.dumps(rep.status())

    def test_html_and_redirect(self):
        from contextlib import contextmanager
        for code, outcome in [(200, "invalid"),(302,"http")]:
            @contextmanager
            def fake(*a, **kw):
                assert not kw["follow_redirects"]
                yield httpx.Response(code,headers={"Content-Type":"text/html"},content=b"error")
            with patch.dict(os.environ,{"OPENPHISH_ENABLED":"true"}),patch.object(httpx,"stream",fake):
                assert feeds.update("openphish") == outcome
                assert check()["openphish"] != "miss"
