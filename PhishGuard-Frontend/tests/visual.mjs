import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
const dir = process.argv[2] || "captures";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const sizes = [
  [1440, 900],
  [1280, 800],
  [768, 1024],
  [390, 844],
  [360, 800],
];
try {
  const page = await browser.newPage({
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3210",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    const url = m.location().url;
    const expected = [404, 500].some(
      (code) =>
        url === new URL("/" + code, page.url()).href &&
        m
          .text()
          .startsWith(
            "Failed to load resource: the server responded with a status of " +
              code,
          ),
    );
    if (
      !expected &&
      (m.type() === "error" || /hydration|did not match/i.test(m.text()))
    )
      errors.push("Console error at " + new URL(page.url()).pathname);
  });
  async function open(path) {
    await page.goto(path);
    const response = await page.reload();
    const expected = path === "/404" ? 404 : path === "/500" ? 500 : 200;
    if (response?.status() !== expected) errors.push("HTTP " + path);
    if (["/403", "/404", "/500"].includes(path))
      await page
        .getByRole("heading", { name: path.slice(1), exact: true })
        .waitFor();
    await page.locator("main,section.center").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  async function capture(name, path) {
    if (path) await open(path);
    if (["dashboard", "admin", "night"].includes(name))
      await page.locator(".recharts-pie").first().waitFor();
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(90);
      const excess = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (excess > 0) errors.push([name, width, excess]);
      await page.screenshot({
        path: dir + "/" + name + width + ".png",
        animations: "disabled",
      });
    }
    console.log(name);
  }
  async function login(role, path) {
    await open("/login");
    await page.getByRole("button", { name: role, exact: true }).click();
    await page.waitForURL("**/" + path);
  }
  await capture("home", "/");
  await capture("scanner", "/check-url");
  await page.getByLabel("URL cần kiểm tra").fill("https://danger.example.test");
  await page.getByLabel("URL cần kiểm tra").press("Enter");
  await page.waitForURL("**/result/*");
  await page.locator(".summary").waitFor();
  await capture("risk");
  for (const name of ["login", "register", "403", "500", "404"])
    await capture(name, "/" + name);
  await login("Người dùng", "dashboard");
  await capture("dashboard");
  for (const name of ["history", "notifications", "report"])
    await capture(name, "/" + name);
  await capture("detail", "/history/240");
  await login("Quản trị viên", "admin");
  await capture("admin");
  for (const name of ["urls", "settings", "users", "history", "reports"])
    await capture("admin-" + name, "/admin/" + name);
  await open("/");
  await page.getByLabel("Giao diện").click();
  await page.getByText("Tối", { exact: true }).click();
  await capture("dark");
  await capture("night", "/admin");
  console.log(errors);
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
