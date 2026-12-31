"""Chạy sau npm run dev trên cổng 3000, khi cổng 8000 và 8001 trống."""

from verify_live import test_env, admin, credentials, server, RISK
from playwright.sync_api import sync_playwright
import os

test_env()
staff = admin()
user = credentials()
reason = "Browser QA " + user["email"].split("@")[0]
events = []


def page():
    p = browser.new_page(
        base_url="http://localhost:3000", viewport={"width": 1440, "height": 900}
    )
    p.on(
        "response",
        lambda r: (
            events.append((r.url.split("/")[-1], r.status))
            if r.url.startswith("http://localhost:8000/")
            else None
        ),
    )
    return p


def click(p, text):
    p.get_by_text(text, exact=True).first.click()


def wait(p, text):
    p.get_by_text(text, exact=True).first.wait_for()


def form(p, values):
    for name, val in values.items():
        p.locator(f"[name={name}]").fill(val)
    p.locator("form .primary").click()


def scan(p, url):
    p.goto("/check-url")
    box = p.get_by_label("URL cần kiểm tra")
    box.fill(url)
    box.press("Enter")
    p.wait_for_url("**/result/*")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), headless=True)
    p = page()
    with server(8000):
        scan(p, "https://guest.test")
        wait(p, "Chưa phát hiện nguy cơ")
        p.reload()
        wait(p, "Chưa phát hiện nguy cơ")
        print("PASS guest refresh")
        p.goto("/register")
        form(p, dict(**user, full_name="Browser QA", confirm_password=user["password"]))
        p.wait_for_url("**/login")
        form(p, user)
        p.wait_for_url("**/dashboard")
        scan(p, "https://first.test")
        wait(p, "Chưa phát hiện nguy cơ")
        scan(p, RISK)
        wait(p, "Nguy hiểm")
        p.get_by_role("note").first.wait_for()
        p.goto("/history")
        wait(p, "2 bản ghi")
        click(p, "Chi tiết")
        wait(p, "Nguy hiểm")
        result = p.url
        p.goto("/notifications")
        with p.expect_response("http://localhost:8000/read") as response:
            click(p, "Đánh dấu đã đọc")
        assert response.value.ok
        p.goto(result)
        p.locator('main a[href^="/report"]').click()
        p.locator("[name=category]").select_option(index=1)
        p.locator("textarea").fill(reason)
        click(p, "Gửi báo cáo")
        wait(p, "Cảm ơn bạn đã gửi báo cáo.")
        print("PASS register login history detail read report")
        m = page()
        m.goto("/login")
        form(m, staff)
        m.wait_for_url("**/admin")
        # Chờ giao diện sau đăng nhập, dùng liên kết thật của Next.js.
        m.get_by_role("heading", name="Tổng quan hệ thống", exact=True).wait_for()
        m.locator('aside nav a[href="/admin/reports"]').click()
        m.wait_for_url("**/admin/reports")
        m.get_by_label("Tìm báo cáo", exact=True).fill(reason)
        report_row = m.locator("tbody tr").filter(has_text=reason)
        report_row.get_by_role("button", name="Chi tiết", exact=True).click()
        click(m, "Phê duyệt")
        with m.expect_response("http://localhost:8000/review") as response:
            click(m, "Xác nhận")
        assert response.value.ok
        m.get_by_text("Xác nhận", exact=True).wait_for(state="hidden")
        print("PASS admin review")
        m.locator('aside nav a[href="/admin/users"]').click()
        m.wait_for_url("**/admin/users")
        m.get_by_label("Tên hoặc email", exact=True).fill(user["email"])
        account_row = m.locator("tbody tr").filter(has_text=user["email"])
        account_row.get_by_role("button", name="Khóa", exact=True).click()
        with m.expect_response("http://localhost:8000/account") as response:
            click(m, "Xác nhận")
        assert response.value.ok
        with p.expect_response("http://localhost:8000/session") as response:
            p.goto("/")
        assert response.value.json()["data"]["current"] is None
        print("PASS review lock denied", set(events))
    with server(8000, "ai"):
        scan(p, "https://offline.test")
        wait(p, "Chưa có kết quả")
        wait(p, "Thất bại")
        print("PASS failed result")
    p.goto("/")
    wait(p, "Thử lại")
    print("PASS offline no mock")
    browser.close()
