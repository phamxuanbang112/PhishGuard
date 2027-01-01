import base64
import os
import time
import unittest
from unittest.mock import patch

import httpx
from app.services import online as o

URL = "https://example.org/docs"


def report(malicious=0, suspicious=0, age=20):
    return {"data":{"type":"url","attributes":{
        "last_analysis_date":int(time.time())-age,
        "last_analysis_stats":{"malicious":malicious, "suspicious":suspicious,
                               "harmless":10, "undetected":2, "timeout":1}}}}


class OnlineTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ,{v:"dummy" for v in o.KEYS.values()})
        env.start()
        self.addCleanup(env.stop)

    def test_google(self):
        def handler(req):
            assert req.method == "GET" and req.url.host == "safebrowsing.googleapis.com"
            assert req.url.params["urls"] == URL
            assert req.headers["x-goog-api-key"] == "dummy"
            assert "dummy" not in str(req.url)
            return httpx.Response(200,json={"cacheDuration":"120.5s","threats":[
                {"url":URL,"threatTypes":["SOCIAL_ENGINEERING"]}]})
        assert o.fetch("google",URL,"dummy",httpx.MockTransport(handler)) == ({"state":"hit"},120.5)

    def test_negative_cache_duration(self):
        assert o.parse_google({"cacheDuration":"60s"}) == ({"state":"miss"},60)
        with self.assertRaises(ValueError):
            o.parse_google({"cacheDuration":"-1s"})

    def test_vt_read_only(self):
        def handler(req):
            assert req.method == "GET" and req.url.host == "www.virustotal.com"
            assert req.headers["x-apikey"] == "dummy"
            assert str(req.url).endswith(base64.urlsafe_b64encode(URL.encode()).decode().rstrip("="))
            return httpx.Response(200,json=report(2))
        data,_ = o.fetch("vt", URL, "dummy", httpx.MockTransport(handler))
        assert data["state"] == "hit" and data["total"] == 15

    def test_verdict(self):
        for args, state in [((0,0),"miss"),((0,1),"review"),((1,0),"review"),
                            ((2,0),"hit"),((8,2,31*86400),"stale")]:
            assert o.parse_vt(report(*args))[0]["state"]==state

    def test_errors(self):
        for provider,code,state in [("vt",404,"unknown"),("google",404,"error"),
                                    ("vt",403,"auth"),("google",429,"quota"),
                                    ("google",302,"error"),("vt",500,"error")]:
            mock = httpx.MockTransport(lambda request:httpx.Response(code))
            assert o.fetch(provider,URL,"dummy",mock)[0]["state"]==state

    def test_private(self):
        with patch.object(o,"fetch") as fetch:
            for url in ("http://localhost/", "https://a.local/", "http://[::1]/",
                        "https://127.0.0.1/", "https://x.test/",URL+"?token=x",
                        URL+"/reset/key",URL+"/login%3Faccess=key","https://user@example.org/"):
                assert o.Provider("vt").query(url)["state"]=="private"
            fetch.assert_not_called()

    def test_no_keys(self):
        with patch.dict(os.environ,{v:"" for v in o.KEYS.values()}),patch.object(o,"fetch") as fetch:
            assert o.lookup(URL,["vt","google"])=={"google":{"state":"off"},"vt":{"state":"off"}}
            fetch.assert_not_called()

    def test_cache(self):
        with patch.object(o,"fetch",return_value=({"state":"miss"},60)) as fetch:
            provider = o.Provider("google")
            assert not provider.query(URL)["cached"] and provider.query(URL)["cached"]
            assert fetch.call_count==1 and URL not in repr(provider.cache)

    def test_limit(self):
        with patch.object(o,"fetch",return_value=({"state":"miss"},60)) as fetch:
            provider = o.Provider("vt")
            for i in range(4):
                provider.query(URL+str(i))
            assert provider.query(URL)["state"]=="quota" and fetch.call_count==4

    def test_google_warning_expiry(self):
        with patch.object(o,"fetch",return_value=({"state":"hit"},3600)) as fetch:
            provider = o.Provider("google")
            assert provider.query(URL)["state"]=="hit"
            with patch.object(o.time,"monotonic",return_value=time.monotonic()+1801):
                assert provider.query(URL)["state"]=="stale" and fetch.call_count==1

    def test_independent(self):
        def single(name,*args):
            if name=="google":
                raise httpx.ReadTimeout("mock")
            return {"state":"hit"},300
        with patch.object(o,"fetch",side_effect=single),patch.object(o,"providers",{n:o.Provider(n) for n in o.KEYS}):
            result=o.lookup(URL,["google","vt"])
            assert result["google"]["state"]=="timeout" and result["vt"]["state"]=="hit"

    def test_bad_response(self):
        with patch.object(o,"fetch",side_effect=ValueError("fake")):
            assert o.Provider("google").query(URL)=={"state":"error"}
