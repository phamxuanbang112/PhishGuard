import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { seed } from "../services/mock.ts";
// Chỉ chạy trên frontend biên dịch với NEXT_PUBLIC_USE_MOCK=false và NEXT_PUBLIC_API_BASE_URL=/audit-api.
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3298",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.setDefaultTimeout(15000);
  let failed = true,
    checks = 0;
  const empty = {
    current: null,
    users: [],
    url_checks: [],
    url_features: [],
    model_versions: [],
    phishing_reports: [],
    prediction_results: [],
    alerts: [],
  };
  await page.route("**/audit-api/**", async (route) => {
    const req = route.request();
    if (req.url().endsWith("/session")) {
      if (failed) return route.fulfill({ status: 503, json: {} });
      return route.fulfill({ json: { data: empty } });
    }
    if (req.url().endsWith("/check")) {
      const d = seed();
      const c = d.url_checks[0];
      const p = d.prediction_results.find((p) => p.check_id === c.check_id);
      const f = d.url_features.find((f) => f.check_id === c.check_id);
      assert.deepEqual(req.postDataJSON(), {
        original_url: "https://review.example.test",
      });
      checks++;
      return route.fulfill({
        json: {
          check_id: c.check_id,
          data: {
            ...empty,
            url_checks: [
              {
                ...c,
                user_id: null,
                original_url: "https://review.example.test",
                normalized_url: "https://review.example.test/",
                domain: null,
              },
            ],
            model_versions: [d.model_versions[0]],
            url_features: [
              { ...f, has_https: null, url_length: null, feature_values: null },
            ],
            prediction_results: [
              {
                ...p,
                risk_level: "DANGEROUS",
                phishing_probability: "0.932500",
                shap_explanation: null,
              },
            ],
          },
        },
      });
    }
    return route.abort();
  });
  await page.goto("/", { timeout: 60000 });
  await page
    .getByRole("alert")
    .filter({ hasText: "Dịch vụ chưa sẵn sàng" })
    .waitFor();
  assert.equal(await page.locator(".scanner").count(), 0);
  failed = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await page.getByLabel("URL cần kiểm tra").fill("https://review.example.test");
  assert.equal(await page.locator(".examples,.demo-label").count(), 0);
  await page.getByLabel("URL cần kiểm tra").press("Enter");
  await page.locator(".summary h1").filter({ hasText: "Nguy hiểm" }).waitFor();
  await page.getByText("93,25%", { exact: true }).waitFor();
  assert.equal(checks, 1);
  assert.ok(
    (await page.getByText("Chưa có dữ liệu", { exact: true }).count()) >= 3,
  );
  assert.equal(
    await page.evaluate(() => sessionStorage.getItem("pg-demo-1")),
    null,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS API stub: HTTP 503, retry, no mock, check, nullable fields, decimal string",
  );
} finally {
  await browser.close();
}
