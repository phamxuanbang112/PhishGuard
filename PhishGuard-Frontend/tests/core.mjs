import test from "node:test";
import assert from "node:assert/strict";
import {
  valid,
  mask,
  percent,
  missing,
  visible,
  risk,
  mapRiskLevel,
  mapReportStatus,
  examples,
} from "../lib/map.ts";
import { seed, demo } from "../services/mock.ts";
test("URL", () => {
  for (const s of [
    "javascript:alert(1)",
    "data:,",
    "file:///x",
    "https://a:b@example.com",
    "x",
  ])
    assert.equal(valid(s), false);
  assert.ok(valid(" https://example.com "));
  assert.equal(mask("https://example.test?a=x"), "https://example.test?•••");
});
test("Trạng thái", () => {
  assert.equal(percent("0.932500"), "93,25%");
  for (const n of [null, "", Infinity, 1.1, -1])
    assert.equal(percent(n), missing);
  assert.equal(mapRiskLevel("???"), 0);
  assert.equal(mapReportStatus("PENDING"), 1);
});
test("Quan hệ và phân quyền", () => {
  const d = seed();
  assert.equal(d.users.length, 24);
  assert.equal(d.url_checks.length, 240);
  for (const r of [
    ...d.url_features,
    ...d.prediction_results,
    ...d.phishing_reports,
    ...d.alerts,
  ])
    assert.ok(d.url_checks.some((c) => c.check_id === r.check_id));
  assert.equal(
    new Set(d.url_features.map((f) => f.check_id)).size,
    d.url_features.length,
  );
  for (const c of d.url_checks)
    if (c.status !== "completed") assert.equal(risk(d, c), 0);
  d.current = "1";
  assert.ok(visible(d).list.every((c) => c.user_id === "1"));
  d.current = "2";
  assert.equal(visible(d).list.length, 240);
});
test("Ba kịch bản", async () => {
  let state;
  globalThis.sessionStorage = {
    getItem: () => state,
    setItem: (_, s) => {
      state = s;
    },
  };
  for (const [i, original_url] of examples.entries()) {
    const { data } = await demo({ action: "check", body: { original_url } });
    assert.equal(risk(data, data.url_checks[0]), i + 1);
  }
});
import { fields } from "../lib/fields.ts";
import { parseResponse, parseSnapshot } from "../lib/adapter.ts";
import { api } from "../services/index.ts";
import { prediction, mapCheckStatus, mapAlertSeverity } from "../lib/map.ts";
test("76 cột SQL, 74 trường DTO công khai và NULL", () => {
  const d = seed();
  assert.deepEqual(parseSnapshot(d), d);
  assert.equal(Object.values(fields).flatMap((x) => Object.keys(x)).length, 74);
  for (const [table, columns] of Object.entries(fields)) {
    const row = { ...d[table][0] };
    const raw = { ...d, [table]: [row] };
    for (const [field, type] of Object.entries(columns)) {
      const saved = row[field];
      row[field] = null;
      if (type.endsWith("?"))
        assert.equal(parseSnapshot(raw)[table][0][field], null);
      else assert.throws(() => parseSnapshot(raw));
      delete row[field];
      assert.throws(() => parseSnapshot(raw));
      row[field] = saved;
    }
  }
  d.users[0].private_field = "not public";
  assert.ok(!("private_field" in parseSnapshot(d).users[0]));
  d.url_checks[0].check_id = "9223372036854775807";
  assert.equal(parseSnapshot(d).url_checks[0].check_id, "9223372036854775807");
  d.url_checks[0].check_id = 9007199254740992;
  assert.throws(() => parseSnapshot(d));
});
test("Khóa, liên kết của cả 7 bảng và tính duy nhất", () => {
  const d = seed();
  for (const [table, columns] of Object.entries(fields)) {
    const pk = Object.keys(columns)[0];
    const rows = d[table];
    assert.equal(rows.length, new Set(rows.map((r) => r[pk])).size);
    for (const r of rows) {
      if (r.user_id != null)
        assert.ok(d.users.some((u) => u.user_id === r.user_id));
      if (r.check_id != null)
        assert.ok(d.url_checks.some((c) => c.check_id === r.check_id));
      if (r.model_id != null)
        assert.ok(d.model_versions.some((m) => m.model_id === r.model_id));
    }
  }
  assert.equal(new Set(d.users.map((u) => u.email)).size, d.users.length);
});
test("Nhiều dự đoán, tính theo check_id, tách trạng thái và accuracy", () => {
  const d = seed();
  d.current = "1";
  const c = d.url_checks[0],
    p = d.prediction_results[0];
  d.url_checks.push({ ...c });
  d.model_versions[0].accuracy = 0.99;
  d.prediction_results.push({
    ...p,
    prediction_id: "9000",
    predicted_at: "2099-01-01T00:00:00Z",
    risk_level: "dangerous",
    phishing_probability: "0.932500",
  });
  assert.equal(
    visible(d).list.filter((x) => x.check_id === c.check_id).length,
    1,
  );
  assert.equal(risk(d, c), 3);
  assert.equal(percent(prediction(d, c).phishing_probability), "93,25%");
  for (const status of ["failed", "pending", "processing", "other"])
    assert.equal(risk(d, { ...c, status }), 0);
  assert.equal(risk({ ...d, prediction_results: [] }, c), 0);
  assert.equal(mapCheckStatus("safe"), 0);
  assert.equal(mapRiskLevel("completed"), 0);
  assert.equal(mapAlertSeverity("safe"), "Thông báo");
});
test("Mock bảo vệ bản ghi, che dữ liệu khi lưu, không phụ thuộc storage khả dụng", async () => {
  let raw = "";
  globalThis.sessionStorage = {
    getItem: () => raw,
    setItem: (_, v) => {
      raw = v;
    },
  };
  const guest = await demo({ action: "reset", body: null });
  assert.equal(guest.data.url_checks.length, 0);
  await assert.rejects(
    demo({ action: "account", body: { user_id: "1", is_active: false } }),
  );
  const identity = {
    email: "personal@example.test",
    password: "TrialPassword88",
    full_name: "Tên giả lập",
  };
  await demo({ action: "register", body: identity });
  await demo({ action: "login", body: identity });
  const { data, check_id } = await demo({
    action: "check",
    body: {
      original_url: "https://example.com/private-path?token=canary#sensitive",
    },
  });
  assert.equal(data.users.length, 1);
  assert.equal(data.url_checks.length, 1);
  await assert.rejects(
    demo({ action: "report", body: { reason: "Test", check_id: "240" } }),
  );
  await assert.rejects(demo({ action: "read", body: { alert_id: "1" } }));
  await demo({
    action: "report",
    body: { check_id, reason: "token=secret84 user@company.example" },
  });
  for (const v of [
    ...Object.values(identity),
    "private-path",
    "canary",
    "sensitive",
    "secret84",
    "user@company.example",
  ])
    assert.equal(raw.includes(v), false);
  assert.ok(parseSnapshot(JSON.parse(raw)));
  globalThis.sessionStorage = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  };
  assert.ok((await demo({ action: "reset", body: null })).data);
});
test("API giả lập bằng stub fetch, không chuyển sang mock khi lỗi", async () => {
  const original = globalThis.fetch,
    base = process.env.NEXT_PUBLIC_API_BASE_URL;
  try {
    process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example.test";
    const d = seed();
    d.current = "1";
    globalThis.fetch = async (url, opt) => {
      assert.equal(url, "https://api.example.test/check");
      assert.equal(opt.method, "POST");
      assert.equal(opt.credentials, "include");
      assert.deepEqual(JSON.parse(opt.body), { original_url: examples[0] });
      return Response.json({ data: d, check_id: "240" });
    };
    assert.equal(
      (await api({ action: "check", body: { original_url: examples[0] } }))
        .check_id,
      "240",
    );
    assert.throws(() => parseResponse({ data: d, check_id: "99999" }, "check"));
    assert.throws(() =>
      parseResponse({ data: { users: [], url_checks: [] } }, "session"),
    );
    for (const status of [401, 403, 404, 500]) {
      globalThis.fetch = async () => new Response("", { status });
      await assert.rejects(api({ action: "session", body: null }));
    }
    globalThis.fetch = async () => {
      throw new TypeError("offline");
    };
    await assert.rejects(
      api({ action: "session", body: null }),
      /Không kết nối/,
    );
  } finally {
    globalThis.fetch = original;
    if (base === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
    else process.env.NEXT_PUBLIC_API_BASE_URL = base;
  }
});

import { evidence } from "../lib/map.ts";
test("Reputation evidence and legacy rows", () => {
  const read = feature_values => evidence({url_features:[{check_id:"1",feature_values}]},{check_id:"1"});
  assert.equal(read(null).hit,false);
  assert.equal(read({team:"miss",phishtank:"expired"}).hit,false);
  assert.equal(read({team:"hit"}).hit,true);
  assert.equal(read({phishtank:"hit"}).hit,true);
  assert.equal(read({team:"secret"}).team,"Chưa đối chiếu");
});

test("OpenPhish hit and empty PhishTank", () => {
  const d = {url_features:[{check_id:"2",feature_values:{openphish:"hit",phishtank:"empty"}}]};
  const s = evidence(d,{check_id:"2"});
  assert.equal(s.hit,true);
  assert.match(s.phishtank,/không có bản ghi/);
  assert.match(s.openphish,/Trùng/);
});

import { combinedRisk } from "../lib/online.ts";
test("Online warnings can only raise local risk", () => {
  assert.equal(combinedRisk(1,{google:{state:"hit"}}),3);
  assert.equal(combinedRisk(1,{vt:{state:"review"}}),2);
  assert.equal(combinedRisk(1,{vt:{state:"hit"}}),3);
  assert.equal(combinedRisk(3,{vt:{state:"miss"}}),3);
  assert.equal(combinedRisk(2,{google:{state:"error"},vt:{state:"unknown"}}),2);
});
