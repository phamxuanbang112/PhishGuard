import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3210",
    viewport: { width: 360, height: 800 },
  });
  p.setDefaultTimeout(5500);
  const press = (key) => p.keyboard.press(key);
  await p.goto("/");
  const homeMenu = p.getByRole("button", { name: "Mở menu" });
  await homeMenu.focus();
  await press("Enter");
  const d = p.getByRole("dialog");
  await d.waitFor();
  assert.equal(await d.getByRole("link").count(), 4);
  for (let i = 0; i < 8; i++) {
    await press("Tab");
    assert.ok(
      await d.evaluate(
        (el) =>
          el.contains(document.activeElement) ||
          document.activeElement === document.body,
      ),
    );
  }
  await press("Escape");
  await d.waitFor({ state: "hidden" });
  await p.getByLabel("Giao diện").focus();
  await press("Enter");
  await press("Tab");
  await press("Escape");
  assert.equal(await p.locator("details[open]").count(), 0);
  await p.goto("/login");
  await p.getByRole("button", { name: "Quản trị viên" }).click();
  await p.waitForURL("**/admin");
  await homeMenu.click();
  await d.getByRole("link", { name: "Quản lý người dùng" }).click();
  await p.waitForURL("**/admin/users");
  await p.getByRole("button", { name: "Khóa", exact: true }).first().focus();
  await press("Enter");
  await d.waitFor();
  await press("Escape");
  await d.waitFor({ state: "hidden" });
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.getByLabel("Thu gọn").click();
  await p.getByLabel("Mở rộng thanh bên").click();
  console.log("OK: drawer, navigation, Escape, dialog, sidebar");
} finally {
  await browser.close();
}
