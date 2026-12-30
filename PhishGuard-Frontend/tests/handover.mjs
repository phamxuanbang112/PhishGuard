import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const baseURL = process.env.TEST_URL || "http://127.0.0.1:3210";
  const page = await browser.newPage({
    baseURL,
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", () => errors.push("pageerror"));
  page.on("console", (m) => {
    if (m.type() === "error" || /hydration|did not match/i.test(m.text()))
      errors.push("console " + new URL(page.url()).pathname);
  });
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      new URL(r.url()).origin !== new URL(baseURL).origin
    )
      errors.push("external");
  });
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  const see = async (name) =>
    page.getByText(name, { exact: true }).first().waitFor();
  const go = async (path) => {
    await page.goto(path);
    await page.locator("main, section.center").first().waitFor();
  };
  const login = async (admin = false) => {
    await go("/login");
    await button(admin ? "Quản trị viên" : "Người dùng").click();
    await page.waitForURL(admin ? "**/admin" : "**/dashboard");
    await page.locator(".kpi").first().waitFor();
  };
  const selector = (s) => page.locator(s).first();
  const menu = () => page.getByLabel("Tài khoản", { exact: true }).click();
  const confirm = () =>
    page
      .getByRole("dialog")
      .last()
      .getByRole("button", { name: "Xác nhận" })
      .click();
  await go("/result/230");
  await see("Không tìm thấy lượt kiểm tra");
  await go("/admin/users");
  await see("Bạn không có quyền truy cập");
  await go("/");
  await selector(".faq summary").click();
  assert.equal(await page.locator(".faq[open]").count(), 1);
  const input = page.getByLabel("URL cần kiểm tra");
  await input.fill("https://safe.example.test");
  await button("Xóa URL").click();
  assert.equal(await input.inputValue(), "");
  const example = "https://review.example.test";
  await page.evaluate((url) => navigator.clipboard.writeText(url), example);
  await button("Dán").click();
  await page.waitForFunction(
    (url) => document.querySelector("input")?.value === url,
    example,
  );
  await input.press("Enter");
  await page.waitForURL("**/result/*");
  await selector(".summary").waitFor();
  await page.reload();
  await selector(".summary").waitFor();
  await selector('main a[href^="/report"]').click();
  await selector('main a[href^="/login"]').click();
  await button("Người dùng").click();
  await page.waitForURL("**/report?check=*");
  assert.equal(await selector("[name=original_url]").inputValue(), example);
  console.log("OK guest, clipboard, login continuation");
  await go("/history/238");
  await see("Không tìm thấy lượt kiểm tra");
  await go("/history/195");
  await see("Chưa có kết quả");
  await go("/history/234");
  await see("Chưa có kết quả");
  await go("/history");
  await page.getByLabel("Số dòng").selectOption("5");
  assert.equal(await page.locator("tbody tr").count(), 5);
  const first = () => selector("tbody tr").innerText();
  const original = await first();
  await button("Trang sau").click();
  assert.notEqual(await first(), original);
  await button("Trang trước").click();
  assert.equal(await first(), original);
  await button("Mới nhất").click();
  assert.notEqual(await first(), original);
  await button("Xóa bộ lọc").click();
  await selector("input[type=search]").fill("safe.example.test");
  await selector("tbody a.ink").click();
  await selector(".summary").waitFor();
  await selector("main details summary").click();
  await see("Ngưỡng phân loại");
  await selector('main a[href="/history"]').click();
  assert.equal(
    await selector("input[type=search]").inputValue(),
    "safe.example.test",
  );
  await selector('a[aria-label="Kiểm tra lại"]').click();
  assert.ok((await input.inputValue()).includes("safe.example.test"));
  await input.fill(
    "https://sample.example.test/private?token=placeholder42#canary",
  );
  await input.press("Enter");
  await page.waitForURL("**/result/*");
  await selector(".summary").waitFor();
  assert.ok(
    !(await page.locator("main").innerText()).includes("placeholder42"),
  );
  await button("Xem đầy đủ").click();
  assert.ok((await page.locator("main").innerText()).includes("placeholder42"));
  await button("Sao chép URL đầy đủ").click();
  assert.ok(
    await page.evaluate(async () =>
      (await navigator.clipboard.readText()).includes("placeholder42"),
    ),
  );
  await page.evaluate(() => navigator.clipboard.writeText(""));
  assert.equal(
    await page.evaluate(() =>
      /placeholder42|canary|private/.test(
        JSON.stringify([sessionStorage, localStorage]),
      ),
    ),
    false,
  );
  const checkId = new URL(page.url()).pathname.split("/").pop();
  await selector('main a[href^="/report"]').click();
  await page.locator("[name=category]").selectOption({ index: 2 });
  await selector("textarea").fill("Báo cáo lần hai");
  await button("Gửi báo cáo").click();
  await see("Cảm ơn bạn đã gửi báo cáo.");
  await go("/dashboard");
  await page.reload();
  await selector(".kpi").waitFor();
  await page.getByLabel("Khoảng thời gian").selectOption("30");
  await page.getByLabel("Khoảng thời gian").selectOption("90");
  await page.getByLabel("Khoảng thời gian").selectOption("0");
  await page.getByLabel("Từ ngày").fill("2000-01-01");
  await page.getByLabel("Đến ngày").fill("2000-01-02");
  await see("Chưa có lượt kiểm tra trong khoảng thời gian này.");
  await go("/notifications");
  const unread = () => selector(".unread").innerText();
  const old = Number(await unread());
  await selector("main select").selectOption("1");
  await button("Đánh dấu đã đọc").click();
  await page.waitForFunction(
    (n) => Number(document.querySelector(".unread")?.textContent) === n - 1,
    old,
  );
  await selector("main select").selectOption("2");
  assert.ok(await page.locator(".read").count());
  console.log(
    "OK record access, masked URL, filters, pagination, report, alerts",
  );
  await login(true);
  await page.reload();
  await selector(".kpi").waitFor();
  await go("/report");
  await see("Bạn không có quyền truy cập");
  await go("/admin/reports");
  await selector("input[type=search]").fill("Báo cáo lần hai");
  await button("Chi tiết").click();
  assert.equal(
    await selector("dialog a.ink").getAttribute("href"),
    "/result/" + checkId,
  );
  await button("Từ chối").click();
  await confirm();
  await page.locator("td .tag").filter({ hasText: "Đã từ chối" }).waitFor();
  await page.getByRole("button", { name: /^Đã từ chối/ }).click();
  assert.equal(await page.locator("tbody tr").count(), 1);
  await go("/admin/urls");
  await button("Các lượt").click();
  assert.ok(await page.locator("dialog a.ink").count());
  await page.keyboard.press("Escape");
  await go("/admin/history");
  await page.getByLabel("Người dùng", { exact: true }).selectOption("guest");
  assert.ok((await first()).includes("Khách"));
  await go("/admin/settings");
  await see("Ngưỡng rủi ro");
  await go("/admin/users");
  await selector("input[type=search]").fill("user@example.test");
  await button("Khóa").click();
  await confirm();
  await button("Mở khóa").waitFor();
  await button("Mở khóa").click();
  await confirm();
  await button("Khóa").waitFor();
  await page
    .locator("aside")
    .getByRole("button", { name: "Đăng xuất" })
    .click();
  await page.waitForURL(baseURL + "/");
  await login();
  await menu();
  await button("Đặt lại dữ liệu").click();
  await confirm();
  await page.waitForURL(baseURL + "/");
  await go("/dashboard");
  await see("Bạn không có quyền truy cập");
  await go("/");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByLabel("Giao diện").click();
  await button("Hệ thống").click();
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  await page.getByLabel("Giao diện").click();
  await button("Sáng").click();
  await page.waitForFunction(() =>
    document.documentElement.classList.contains("light"),
  );
  assert.deepEqual(errors, []);
  console.log(
    "OK rejection, admin URL and history, lock/unlock, logout, reset, system theme",
  );
} finally {
  await browser.close();
}
