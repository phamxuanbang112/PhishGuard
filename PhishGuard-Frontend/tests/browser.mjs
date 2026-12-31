import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3210",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const text = (s) => p.getByText(s, { exact: true }).first(),
    click = async (s) => text(s).click(),
    wait = async (s) => text(s).waitFor(),
    pause = (ms) => p.waitForTimeout(ms),
    goto = async (url) => {
      await p.goto(url);
      await p.locator("main,section.center").first().waitFor();
      await pause(150);
    },
    size = (width) =>
      p.setViewportSize({ width, height: width <= 430 ? 844 : 900 });
  const shot = async (name) => {
    await pause(550);
    await p.screenshot({
      path: "docs/screenshots/" + name + ".png",
      fullPage: true,
    });
    console.log(name);
  };
  async function widths(name) {
    for (const w of [360, 390, 430, 768, 1024, 1280, 1920, 1440]) {
      await size(w);
      await pause(80);
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        errors.push(name + " overflow " + w);
    }
  }
  const login = async (role) => {
    await goto("/login");
    await click(role);
    await p.waitForURL(role === "Người dùng" ? "**/dashboard" : "**/admin");
    await pause(350);
  };
  await goto("/");
  await shot("home");
  await widths("home");
  await size(390);
  await shot("mobile");
  await size(1440);
  const scan = async (url) => {
    const input = p.getByLabel("URL cần kiểm tra");
    await input.fill(url);
    await input.press("Enter");
  };
  await scan("javascript:test");
  await p.locator("p[role=alert]").waitFor();
  for (const x of ["error", "timeout"]) {
    await scan("https://" + x + ".example.test");
    await p.locator("p[role=alert]").waitFor();
  }
  for (const [i, k] of ["safe", "review", "danger"].entries()) {
    await goto("/");
    await click(k + ".example.test");
    await p.getByLabel("URL cần kiểm tra").press("Enter");
    await p.waitForURL("**/result/*");
    await wait(["Chưa phát hiện nguy cơ", "Nghi ngờ", "Nguy hiểm"][i]);
    await shot(k);
    await widths(k);
  }
  await p.reload();
  await wait("Nguy hiểm");
  await goto("/login");
  await shot("login");
  await goto("/register");
  await shot("register");
  for (const [name, value] of Object.entries({
    full_name: "Kiểm thử",
    email: "test@example.test",
    password: "Example1",
    confirm_password: "Example1",
  }))
    await p.locator("[name=" + name + "]").fill(value);
  await p.locator("form .primary").click();
  await p.waitForURL("**/login");
  await p.locator("[name=email]").fill("test@example.test");
  await p.locator("[name=password]").fill("Example1");
  await p.locator("form .primary").click();
  await wait("Xin chào, Kiểm thử");
  await goto("/history");
  await wait("Chưa có bản ghi");
  await goto("/admin");
  await wait("Bạn không có quyền truy cập");
  await login("Người dùng");
  await shot("dashboard");
  await widths("dashboard");
  const total = Number(await p.locator(".kpi b").first().innerText());
  await goto("/check-url");
  await shot("scanner");
  await scan(
    "https://sample.example.test/" + "a".repeat(400) + "?token=hidden",
  );
  await p.waitForURL("**/result/*");
  await wait("Nghi ngờ");
  await widths("long");
  assert.ok(!(await p.locator("main").innerText()).includes("token=hidden"));
  await goto("/dashboard");
  assert.equal(
    Number(await p.locator(".kpi b").first().innerText()),
    total + 1,
  );
  await goto("/history");
  await shot("history");
  await widths("history");
  await p.locator("input[type=search]").fill("sample.example.test");
  await p.getByLabel("Mức rủi ro").selectOption("2");
  await p.getByLabel("Trạng thái").selectOption("1");
  await p.getByLabel("Từ ngày").fill("2020-01-01");
  await wait("1 bản ghi");
  await click("Chi tiết");
  await wait("Nghi ngờ");
  await p.reload();
  await wait("Nghi ngờ");
  await p.locator('main a[href^="/report"]').click();
  await p.locator("[name=original_url]").waitFor();
  assert.ok(
    (await p.locator("[name=original_url]").inputValue()).includes(
      "sample.example.test",
    ),
  );
  await goto("/report");
  await shot("report");
  await p.locator("[name=original_url]").fill("https://report.example.test");
  await p.locator("[name=category]").selectOption({ index: 1 });
  await p.locator("textarea").fill("Báo cáo kiểm thử");
  await click("Gửi báo cáo");
  await wait("Cảm ơn bạn đã gửi báo cáo.");
  await goto("/notifications");
  await shot("notifications");
  await click("Đánh dấu đã đọc");
  await pause(350);
  await login("Quản trị viên");
  await shot("admin");
  await widths("admin");
  const pending = Number(await p.locator(".kpi b").last().innerText());
  await goto("/admin/reports");
  await shot("reports");
  await widths("reports");
  await wait("Báo cáo kiểm thử");
  await click("Chi tiết");
  await click("Phê duyệt");
  await click("Xác nhận");
  await pause(350);
  await goto("/admin");
  assert.equal(
    Number(await p.locator(".kpi b").last().innerText()),
    pending - 1,
  );
  await goto("/admin/users");
  await shot("users");
  await widths("users");
  await p.locator("input[type=search]").fill("user@example.test");
  await click("Khóa");
  await click("Xác nhận");
  await p
    .locator("td .tag")
    .getByText("Đã khóa", { exact: true })
    .or(p.locator("td .tag").filter({ hasText: "Đã khóa" }))
    .first()
    .waitFor();
  await goto("/login");
  await click("Người dùng");
  await p.locator("form [role=alert]").waitFor();
  await goto("/");
  await p.getByLabel("Giao diện").click();
  await click("Tối");
  await shot("dark");
  await widths("dark");
  await login("Quản trị viên");
  await shot("admin-dark");
  await widths("admin-dark");
  for (const url of ["/admin/history", "/admin/urls", "/admin/settings"]) {
    await goto(url);
    await shot(url.split("/").pop() + "-dark");
    await widths(url);
  }
  console.log(errors);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
