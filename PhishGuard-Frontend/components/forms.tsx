"use client";
import { useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Eye,
  EyeOff,
  ArrowLeft,
  CheckCircle,
  User,
  Settings,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { useStore } from "./store";
import { Demo } from "./shell";
import { Circuit } from "./signal";
import { mock, valid, redacted } from "@/lib/map";
import type { ReportFormValues } from "@/lib/types";
import { ReportStatusBadge } from "./ui";
const emailValid = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
function Password({
  confirm = false,
  reg,
}: {
  confirm?: boolean;
  reg: boolean;
}) {
  const [visible, set] = useState(false),
    [p, type] = useState("");
  return (
    <label>
      {confirm ? "Xác nhận mật khẩu" : "Mật khẩu"}
      <div className="password">
        <input
          name={confirm ? "confirm_password" : "password"}
          type={visible ? "text" : "password"}
          autoComplete={reg ? "new-password" : "current-password"}
          onChange={(e) => type(e.target.value)}
        />
        <button
          type="button"
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {reg && !confirm && (
        <small>
          {p.length < 8
            ? "Ít nhất 8 ký tự"
            : /[A-Z]/.test(p) && /\d/.test(p) && p.length >= 12
              ? "Mật khẩu mạnh"
              : "Nên kết hợp chữ hoa, chữ số và ít nhất 12 ký tự."}
        </small>
      )}
    </label>
  );
}
export function Auth() {
  const reg = usePathname() === "/register",
    router = useRouter(),
    { run, busy } = useStore(),
    [error, set] = useState(""),
    id = useSearchParams().get("report");
  async function login(email: string, password: string, full_name = "") {
    set("");
    try {
      if (reg) {
        await run({ action: "register", body: { email, password, full_name } });
        toast.success("Đăng ký thành công. Hãy đăng nhập.");
        router.push("/login" + (id ? "?report=" + encodeURIComponent(id) : ""));
        return;
      }
      const { data } = await run({
        action: "login",
        body: { email, password },
      });
      router.replace(
        data.users.find((u) => u.user_id === data.current)?.role === "admin"
          ? "/admin"
          : id
            ? "/report?check=" + encodeURIComponent(id)
            : "/dashboard",
      );
    } catch (e) {
      set((e as Error).message);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      email = String(f.get("email")).trim().toLowerCase(),
      password = String(f.get("password")),
      name = String(f.get("full_name") || "").trim();
    if (reg && !name) return set("Vui lòng nhập họ và tên.");
    if (!emailValid(email)) return set("Email không hợp lệ.");
    if (!password || (reg && password.length < 8))
      return set(
        reg ? "Mật khẩu cần ít nhất 8 ký tự." : "Vui lòng nhập mật khẩu.",
      );
    if (reg && password !== f.get("confirm_password"))
      return set("Mật khẩu xác nhận chưa khớp.");
    login(email, password, name);
  }
  return (
    <main className="auth">
      <section className="hero center">
        <div className="relative">
          <Circuit />
          <h1>
            Kiểm tra trước
            <br />
            <em>khi nhấp.</em>
          </h1>
          <p>Phát hiện nguy cơ lừa đảo từ đường dẫn bằng trí tuệ nhân tạo.</p>
        </div>
      </section>
      <form noValidate className="stack" onSubmit={submit}>
        <Link className="row" href="/">
          <ArrowLeft />
          Trang chủ
        </Link>
        <div>
          <h1>{reg ? "Tạo tài khoản" : "Chào mừng bạn trở lại"}</h1>
          <p>Theo dõi lịch sử kiểm tra và cảnh báo của bạn.</p>
        </div>
        {reg && (
          <label>
            Họ và tên
            <input name="full_name" maxLength={100} autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={150}
            placeholder="ban@example.com"
          />
        </label>
        <Password reg={reg} />
        {reg && <Password reg confirm />}
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "Đang xử lý…" : reg ? "Đăng ký" : "Đăng nhập"}
        </button>
        <div className="center">
          {reg ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
          <Link
            className="ink"
            href={
              (reg ? "/login" : "/register") +
              (id ? "?report=" + encodeURIComponent(id) : "")
            }
          >
            {reg ? "Đăng nhập" : "Đăng ký"}
          </Link>
        </div>
        {mock && (
          <div className="stack center muted">
            <Demo />
            <small>
              Chỉ dùng thông tin và mật khẩu giả lập.{" "}
              {reg && "Tải lại trang sẽ xóa mật khẩu demo đã đăng ký."}
            </small>
            {!reg && (
              <div className="row justify-center">
                {["user", "admin"].map((role, i) => (
                  <button
                    key={role}
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => login(role + "@example.test", "Demo1234")}
                  >
                    {i ? <Settings /> : <User />}
                    {i ? "Quản trị viên" : "Người dùng"}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </main>
  );
}
export function ReportPage() {
  const { data, me, run, busy, guestReport, list } = useStore(),
    id = useSearchParams().get("check"),
    [sent, set] = useState(false),
    [error, fail] = useState("");
  const c =
    list.find((x) => x.check_id === id) ??
    (guestReport?.check_id === id ? guestReport : undefined);
  const initial = c?.original_url ?? "";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(
      new FormData(e.currentTarget),
    ) as unknown as ReportFormValues;
    const original_url = f.original_url.trim(),
      reason = f.reason.trim();
    const reuse =
      c?.user_id === data.current && c?.original_url === original_url;
    if (!reuse && !valid(original_url))
      return fail(
        "URL cần bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập.",
      );
    if (!reason || !emailValid(f.email) || !f.category)
      return fail("Vui lòng chọn loại hình, nhập mô tả và email hợp lệ.");
    try {
      const check_id =
        c && reuse
          ? c.check_id
          : (await run({ action: "check", body: { original_url } })).check_id;
      if (!check_id) throw Error("Chưa nhận được mã lượt kiểm tra.");
      await run({ action: "report", body: { check_id, reason } });
      set(true);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <main className="wrap formPage stack">
      <h1>Báo cáo lừa đảo</h1>
      <Demo />
      {!me ? (
        <div className="box stack">
          <p>Đăng nhập để gửi báo cáo cho quản trị viên.</p>
          <Link
            className="primary"
            href={"/login?report=" + encodeURIComponent(id || "new")}
          >
            Đăng nhập
          </Link>
        </div>
      ) : sent ? (
        <div className="box stack">
          <CheckCircle />
          <h2>Cảm ơn bạn đã gửi báo cáo.</h2>
          <ReportStatusBadge s="pending" />
          <Link href="/dashboard" className="ink">
            Về tổng quan
          </Link>
        </div>
      ) : (
        <form className="box stack" onSubmit={submit} noValidate>
          <label>
            URL cần báo cáo
            <input
              name="original_url"
              key={id}
              defaultValue={initial}
              placeholder="https://example.com"
            />
          </label>
          {redacted(initial) && (
            <small>
              URL gốc đã được ẩn khi tải lại. Giữ nguyên để báo cáo lượt #{id},
              hoặc nhập URL mới để kiểm tra lại.
            </small>
          )}
          <label>
            Loại hình lừa đảo
            <select name="category" defaultValue="">
              <option value="" disabled>
                Chọn loại hình
              </option>
              {[
                "Giả mạo ngân hàng",
                "Giả mạo mạng xã hội",
                "Giả mạo sàn thương mại điện tử",
                "Giả mạo trang đăng nhập",
                "Lừa đảo trúng thưởng",
                "Khác",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Mô tả chi tiết
            <textarea
              name="reason"
              rows={4}
              placeholder="Điều gì khiến bạn nghi ngờ đường dẫn này?"
            />
          </label>
          <label>
            Email liên hệ
            <input
              type="email"
              name="email"
              maxLength={150}
              defaultValue={me.email}
            />
          </label>
          <small>
            Danh mục tạm thời. Chỉ mã lượt kiểm tra và mô tả được gửi.{" "}
            {mock && "Mô tả được lưu trong phiên demo."} Tránh nhập dữ liệu cá
            nhân.
          </small>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            <Send />
            {busy ? "Đang gửi…" : "Gửi báo cáo"}
          </button>
        </form>
      )}
    </main>
  );
}
