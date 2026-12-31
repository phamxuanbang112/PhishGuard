"use client";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, useEffect, Suspense, type ReactNode } from "react";
import {
  Bell,
  Menu,
  X,
  Sun,
  Moon,
  Monitor,
  LayoutDashboard,
  ScanLine,
  Flag,
  History,
  Users,
  Link2,
  Settings,
  Database,
  LogOut,
  PanelLeft,
  ChevronDown,
  FlaskConical,
  RotateCcw,
} from "lucide-react";
import { mock } from "@/lib/map";
import { Provider, useStore, LoadingSkeleton } from "./store";
export function Logo() {
  return (
    <Link href="/" className="logo">
      <span />
      PhishGuard
    </Link>
  );
}
export function ReportLink() {
  const { admin } = useStore();
  return (
    <Link href={admin ? "/admin/reports" : "/report"}>
      {admin ? "Quản lý báo cáo" : "Báo cáo lừa đảo"}
    </Link>
  );
}
export function Demo() {
  return (
    mock && (
      <small className="row demo-label">
        <FlaskConical />
        Dữ liệu mô phỏng
      </small>
    )
  );
}
export function ErrorState({ code, title }: { code: string; title: string }) {
  return (
    <section className="center error-page">
      <h1>{code}</h1>
      <h2>{title}</h2>
      <Link className="primary mt-6" href="/">
        Về trang chủ
      </Link>
    </section>
  );
}
export function Denied() {
  return <ErrorState code="403" title="Bạn không có quyền truy cập" />;
}
export function Failure() {
  return <ErrorState code="500" title="Đã xảy ra lỗi hệ thống" />;
}
export function Modal({
  close,
  children,
  drawer = false,
  title,
}: {
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={drawer ? "drawer" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="stack">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="Đóng" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Popup({
  label,
  icon,
  children,
}: {
  label: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details
      className="popup"
      ref={ref}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label={label}>{icon}</summary>
      <div
        className="box"
        onClick={() => {
          ref.current!.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
function ThemeToggle() {
  const { setTheme, theme } = useTheme();
  return (
    <Popup
      label="Giao diện"
      icon={
        <>
          <Sun className="light" />
          <Moon className="night" />
        </>
      }
    >
      {["light", "dark", "system"].map((x, i) => {
        const Icon = [Sun, Moon, Monitor][i];
        return (
          <button
            className={theme === x ? "active" : ""}
            key={x}
            onClick={() => setTheme(x)}
          >
            <Icon />
            {["Sáng", "Tối", "Hệ thống"][i]}
          </button>
        );
      })}
    </Popup>
  );
}
const pub = ["/", "/check-url", "/report"],
  user = ["/dashboard", "/check-url", "/history", "/report", "/notifications"],
  management = [
    "/admin",
    "/admin/users",
    "/admin/urls",
    "/admin/history",
    "/admin/reports",
    "/admin/settings",
    "/admin/sources",
  ];
const names: Record<string, string> = Object.fromEntries(
  [...pub, "/dashboard", "/history", "/notifications", ...management].map(
    (p, i) => [
      p,
      [
        "Trang chủ",
        "Kiểm tra URL",
        "Báo cáo lừa đảo",
        "Tổng quan",
        "Lịch sử kiểm tra",
        "Thông báo",
        "Tổng quan hệ thống",
        "Quản lý người dùng",
        "Quản lý URL",
        "Lịch sử phát hiện",
        "Quản lý báo cáo",
        "Cấu hình hệ thống",
        "Nguồn cảnh báo",
      ][i],
    ],
  ),
);
function Account({ side = false }: { side?: boolean }) {
  const { me, admin, run, busy } = useStore(),
    router = useRouter();
  const [reset, set] = useState(false);
  if (!me)
    return (
      <>
        <Link href="/login" className="signin">
          Đăng nhập
        </Link>
        <Link className="primary" href="/register">
          Đăng ký
        </Link>
      </>
    );
  const home = admin ? "/admin" : "/dashboard";
  const logout = async (clear = false) => {
    try {
      await run({ action: clear ? "reset" : "logout", body: null });
    } catch {
      return;
    }
    set(false);
    router.replace("/");
  };
  const avatar = (
    <b className="avatar">
      {me.full_name[0]}
      {me.full_name.split(" ").at(-1)?.[0]}
    </b>
  );
  return (
    <>
      {!side && (
        <Link className="signin" href={home}>
          Tổng quan
        </Link>
      )}
      <Popup
        icon={
          <>
            {avatar}
            <ChevronDown />
          </>
        }
        label="Tài khoản"
      >
        <strong>{me.full_name}</strong>
        <Link href="/">Trang chủ</Link>
        <Link href={home}>
          <LayoutDashboard />
          {names[home]}
        </Link>
        {mock && (
          <button onClick={() => set(true)}>
            <RotateCcw />
            Đặt lại dữ liệu
          </button>
        )}
        <button onClick={() => logout()}>
          <LogOut />
          Đăng xuất
        </button>
      </Popup>
      {reset && (
        <Modal title="Đặt lại dữ liệu mẫu?" close={() => set(false)}>
          <p>Thao tác này xóa các thay đổi trong phiên demo.</p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => logout(true)}
          >
            Xác nhận
          </button>
        </Modal>
      )}
    </>
  );
}
function Frame({ children }: { children: ReactNode }) {
  const router = useRouter(),
    path = usePathname(),
    { me, admin, alerts, run } = useStore(),
    [small, fold] = useState(false),
    [open, show] = useState(false);
  const manage = path === "/admin" || path.startsWith("/admin/"),
    personal =
      path === "/history" ||
      path.startsWith("/history/") ||
      ["/notifications", "/dashboard"].includes(path);
  const side =
    me &&
    (manage ||
      personal ||
      (!admin && ["/check-url", "/report"].includes(path)));
  const links = manage
    ? management
    : side
      ? user
      : admin
        ? ["/", "/check-url", "/admin/reports"]
        : pub;
  const nav = (
    <nav>
      {links.map((p, i) => {
        const Icon = (
          manage
            ? [LayoutDashboard, Users, Link2, History, Flag, Settings, Database]
            : [LayoutDashboard, ScanLine, History, Flag, Bell]
        )[i];
        return (
          <Link
            aria-current={path === p ? "page" : undefined}
            title={names[p]}
            key={p}
            href={p}
            onClick={() => show(false)}
            className={
              path === p || (p === "/history" && path.startsWith("/history/"))
                ? "active"
                : ""
            }
          >
            {side && <Icon />}
            <span>{names[p]}</span>
          </Link>
        );
      })}
    </nav>
  );
  const drawer = (
    <>
      <button
        className="hamb"
        aria-expanded={open}
        aria-label="Mở menu"
        onClick={() => show(true)}
      >
        <Menu />
      </button>
      {open && (
        <Modal drawer title="PhishGuard" close={() => show(false)}>
          {nav}
          {side && (
            <>
              <Link href="/" onClick={() => show(false)}>
                Trang chủ
              </Link>
              <ThemeToggle />
            </>
          )}
          {!me && (
            <Link href="/login" onClick={() => show(false)}>
              Đăng nhập
            </Link>
          )}
          <Demo />
        </Modal>
      )}
    </>
  );
  if (
    (manage && !admin) ||
    (personal && (!me || admin)) ||
    (admin && path === "/report")
  )
    return <Denied />;
  if (!side)
    return (
      <>
        <header>
          <div className="wrap between">
            {drawer}
            <Logo />
            {nav}
            <div className="row">
              <ThemeToggle />
              <Account />
            </div>
          </div>
        </header>
        {children}
      </>
    );
  return (
    <div className={"workspace " + (small ? "mini" : "")}>
      <aside>
        <Logo />
        <small>{manage ? "QUẢN TRỊ" : "CÁ NHÂN"}</small>
        {nav}
        <div className="mt-auto stack">
          <Demo />
          <div className="between">
            <span>{me.full_name}</span>
            {!small && <ThemeToggle />}
          </div>
          <button
            aria-label="Đăng xuất"
            onClick={async () => {
              try {
                await run({ action: "logout", body: null });
              } catch {
                return;
              }
              router.replace("/");
            }}
          >
            <LogOut />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="between px-4">
          {drawer}
          <button
            className="collapseBtn"
            aria-label={small ? "Mở rộng thanh bên" : "Thu gọn"}
            aria-expanded={!small}
            onClick={() => fold(!small)}
          >
            <PanelLeft />
          </button>
          <small className="mr-auto crumbs">
            <span>
              {manage ? "Quản trị" : "Cá nhân"}
              <ChevronDown />
            </span>
            {names[path] || "Chi tiết"}
          </small>
          <div className="row">
            {small && <ThemeToggle />}
            {!manage && (
              <Popup
                label="Thông báo"
                icon={
                  <>
                    <Bell />
                    <span className="unread">
                      {alerts.filter((a) => !a.is_read).length}
                    </span>
                  </>
                }
              >
                {alerts.slice(0, 3).map((a) => (
                  <Link key={a.alert_id} href={"/history/" + a.check_id}>
                    {a.message}
                  </Link>
                ))}
                <Link href="/notifications">Tất cả thông báo</Link>
              </Popup>
            )}
            <Account side />
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light">
      <Toaster richColors />
      <Provider>
        <Suspense fallback={<LoadingSkeleton />}>
          <Frame>{children}</Frame>
        </Suspense>
      </Provider>
    </ThemeProvider>
  );
}
