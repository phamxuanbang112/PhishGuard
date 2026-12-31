"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowUpDown,
  RotateCcw,
  Search,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useStore } from "./store";
import {
  mapReportStatus,
  evidence,
  mapCheckStatus,
  checks,
  reports,
  risks,
  mask,
  date,
  percent,
  risk,
  prediction,
  day,
  missing,
  mock,
  redacted,
} from "@/lib/map";
import type { Command, Report, User, Check } from "@/lib/types";
import { Modal, Demo } from "./shell";
import { RiskBadge } from "./risk";
import {
  PageHeader,
  AccountStatusBadge,
  ProcessingStatusBadge,
  AlertBadge,
  ReportStatusBadge,
  CopyButton,
  EmptyState,
} from "./ui";
import { RiskSummary } from "./result";
type Row = {
  id: string;
  time: string;
  search: string;
  cells: ReactNode[];
  status: number;
  group: number;
  person?: string;
};
const empty = {
  q: "",
  status: 0,
  group: 0,
  from: "",
  to: "",
  person: "",
  page: 1,
  size: 10,
  asc: false,
};
const filters = new Map<string, typeof empty>();
function Select({
  labels,
  value,
  change,
}: {
  labels: string[];
  value: number;
  change: (v: number) => void;
}) {
  return (
    <select
      aria-label={labels[0]}
      value={value}
      onChange={(e) => change(+e.target.value)}
    >
      {labels.map((x, i) => (
        <option key={x} value={i}>
          {x}
        </option>
      ))}
    </select>
  );
}
export function Records() {
  const path = usePathname(),
    users = path === "/admin/users",
    reviews = path === "/admin/reports",
    urls = path === "/admin/urls";
  const { data, list, admin, me, run, busy } = useStore(),
    [f, set] = useState(() => filters.get(me?.user_id + path) || empty);
  function update(part: Partial<typeof empty>) {
    const next = { ...f, page: 1, ...part };
    set(next);
    filters.set(me?.user_id + path, next);
  }
  const [user, select] = useState<User>(),
    [report, show] = useState<Report>(),
    [related, group] = useState<Check[]>(),
    [confirm, ask] = useState<{ label: string; command: Command }>();
  const close = () => {
    select(undefined);
    show(undefined);
    group(undefined);
  };
  const owner = (id: string | null) =>
    id === null
      ? "Khách"
      : (data.users.find((u) => u.user_id === id)?.full_name ?? missing);
  const button = (click: () => void) => (
    <button className="ink" onClick={click}>
      Chi tiết
    </button>
  );
  const account = (u: User) =>
    u.user_id !== me?.user_id && (
      <button
        className="secondary-button"
        onClick={() =>
          ask({
            label: (u.is_active ? "Khóa " : "Mở khóa ") + u.full_name,
            command: {
              action: "account",
              body: { user_id: u.user_id, is_active: !u.is_active },
            },
          })
        }
      >
        {u.is_active ? "Khóa" : "Mở khóa"}
      </button>
    );
  const link = (c: Check) => (
    <Link
      className="ink"
      href={(admin ? "/result/" : "/history/") + c.check_id}
    >
      Chi tiết
    </Link>
  );
  const url = (c: Check) => (
    <div className="urlcell">
      <strong>{c.domain ?? missing}</strong>
      <code>{mask(c.original_url)}</code>
    </div>
  );
  const urlKey = (c: Check) =>
    redacted(c.normalized_url) ? c.check_id : c.normalized_url;
  const byURL = new Map<string, Check[]>();
  if (urls)
    for (const c of list) {
      const key = urlKey(c);
      const previous = byURL.get(key);
      if (previous) previous.push(c);
      else byURL.set(key, [c]);
    }
  const headers = users
    ? ["ID", "Họ và tên", "Vai trò", "Trạng thái", "Ngày tạo", "Thao tác"]
    : reviews
      ? [
          "ID",
          "URL",
          "Người gửi",
          "Lý do",
          "Trạng thái",
          "Ngày gửi",
          "Ngày duyệt",
          "Thao tác",
        ]
      : [
          ...(admin && !urls ? ["ID", "Người kiểm tra"] : []),
          "URL",
          ...(urls ? ["Số lượt"] : []),
          "Rủi ro",
          data.model_versions.some((m) => m.algorithm === "rules")
            ? "Điểm (có quy tắc thử nghiệm)"
            : "Điểm của bộ dự đoán",
          "Trạng thái",
          "Thời gian",
          "Thao tác",
        ];
  const rows: Row[] = users
    ? data.users.map((u) => ({
        id: u.user_id,
        time: u.created_at,
        search: u.full_name + " " + u.email,
        group: u.role === "admin" ? 2 : 1,
        status: u.is_active ? 1 : 2,
        cells: [
          u.user_id,
          <div key="name">
            <strong>{u.full_name}</strong>
            <small>{u.email}</small>
          </div>,
          u.role,
          <AccountStatusBadge key="s" active={u.is_active} />,
          date(u.created_at),
          <div key="a" className="row">
            {button(() => select(u))}
            {account(u)}
          </div>,
        ],
      }))
    : reviews
      ? data.phishing_reports.map((r) => {
          const c = list.find((c) => c.check_id === r.check_id);
          return {
            id: r.report_id,
            time: r.reported_at,
            search: [
              r.report_id,
              c?.original_url,
              owner(r.user_id),
              r.reason,
            ].join(" "),
            status: mapReportStatus(r.status),
            group: 0,
            cells: [
              r.report_id,
              c ? url(c) : missing,
              owner(r.user_id),
              r.reason ?? missing,
              <ReportStatusBadge key="s" s={r.status} />,
              date(r.reported_at),
              date(r.reviewed_at),
              button(() => show(r)),
            ],
          };
        })
      : (urls ? Array.from(byURL.values(), (a) => a[0]) : list).map((c) => {
          const n = risk(data, c);
          return {
            id: c.check_id,
            time: c.checked_at,
            search: c.original_url + " " + (c.domain ?? ""),
            group: n || 4,
            status: mapCheckStatus(c.status),
            person: c.user_id || "guest",
            cells: [
              ...(admin && !urls ? [c.check_id, owner(c.user_id)] : []),
              url(c),
              ...(urls ? [byURL.get(urlKey(c))?.length] : []),
              <RiskBadge key="r" n={n} />,
              evidence(data, c).hit ? "Trùng danh sách" : n ? percent(prediction(data, c)?.phishing_probability) : missing,
              <ProcessingStatusBadge key="s" s={c.status} />,
              date(c.checked_at),
              <div key="a" className="row">
                {link(c)}
                {urls && buttonRelated(c)}
                {!admin && !redacted(c.original_url) && (
                  <>
                    <CopyButton s={c.original_url} />
                    <Link
                      aria-label="Kiểm tra lại"
                      title="Kiểm tra lại"
                      href={"/check-url?retry=" + c.check_id}
                    >
                      <RotateCcw />
                    </Link>
                  </>
                )}
              </div>,
            ],
          };
        });
  function buttonRelated(c: Check) {
    return (
      <button onClick={() => group(byURL.get(urlKey(c)))}>Các lượt</button>
    );
  }
  const filtered = rows
    .filter((r) => {
      const d = day(new Date(r.time));
      return (
        (!f.from || d >= f.from) &&
        (!f.to || d <= f.to) &&
        (!f.person || r.person === f.person) &&
        (!f.status || r.status === f.status) &&
        (!f.group || r.group === f.group) &&
        r.search.toLowerCase().includes(f.q.toLowerCase().trim())
      );
    })
    .sort(
      (a, b) => (Date.parse(b.time) - Date.parse(a.time)) * (f.asc ? -1 : 1),
    );
  const pages = Math.max(1, Math.ceil(filtered.length / f.size)),
    page = Math.min(f.page, pages);
  const check = list.find((c) => c.check_id === report?.check_id);
  return (
    <main className="wrap stack">
      <PageHeader
        title={
          users
            ? "Quản lý người dùng"
            : reviews
              ? "Quản lý báo cáo"
              : urls
                ? "Quản lý URL"
                : admin
                  ? "Lịch sử phát hiện"
                  : "Lịch sử kiểm tra"
        }
        desc={
          users
            ? "Xem hồ sơ và trạng thái tài khoản."
            : reviews
              ? "Xem xét các báo cáo lừa đảo từ cộng đồng."
              : urls
                ? "Kết quả mới nhất theo từng URL chuẩn hóa."
                : admin
                  ? "Các lượt kiểm tra trên toàn hệ thống."
                  : "Tìm lại kết quả phân tích của bạn."
        }
        scan={!admin}
      />
      {reviews && (
        <div className="row flex-wrap report-tabs">
          {["Tất cả", ...reports.slice(1)].map((s, i) => (
            <button
              key={s}
              aria-pressed={f.status === i}
              className={f.status === i ? "active" : ""}
              onClick={() => update({ status: i })}
            >
              {s} · {rows.filter((r) => !i || r.status === i).length}
            </button>
          ))}
        </div>
      )}
      <div className="box tablebox">
        <div className="row toolbar flex-wrap">
          <label className="row">
            <Search />
            <input
              type="search"
              aria-label={
                users
                  ? "Tên hoặc email"
                  : reviews
                    ? "Tìm báo cáo"
                    : "Tìm URL hoặc tên miền"
              }
              placeholder={
                users
                  ? "Tên hoặc email"
                  : reviews
                    ? "Tìm báo cáo"
                    : "Tìm URL hoặc tên miền"
              }
              value={f.q}
              onChange={(e) => update({ q: e.target.value })}
            />
          </label>
          {!reviews && (
            <>
              <Select
                labels={
                  users
                    ? ["Vai trò", "user", "admin"]
                    : ["Mức rủi ro", ...risks.slice(1), risks[0]]
                }
                value={f.group}
                change={(group) => update({ group })}
              />
              <Select
                labels={
                  users
                    ? ["Trạng thái", "Đang hoạt động", "Đã khóa"]
                    : ["Trạng thái", ...checks.slice(1)]
                }
                value={f.status}
                change={(status) => update({ status })}
              />
            </>
          )}
          {admin && !users && !reviews && !urls && (
            <select
              aria-label="Người dùng"
              value={f.person}
              onChange={(e) => update({ person: e.target.value })}
            >
              <option value="">Mọi người</option>
              <option value="guest">Khách</option>
              {data.users.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.full_name}
                </option>
              ))}
            </select>
          )}
          {!users && (
            <div className="date-pair">
              <input
                type="date"
                aria-label="Từ ngày"
                value={f.from}
                onChange={(e) => update({ from: e.target.value })}
              />
              <span aria-hidden>–</span>
              <input
                type="date"
                aria-label="Đến ngày"
                value={f.to}
                onChange={(e) => update({ to: e.target.value })}
              />
            </div>
          )}
          <button onClick={() => update({ asc: !f.asc })}>
            <ArrowUpDown />
            {f.asc ? "Cũ nhất" : "Mới nhất"}
          </button>
          <button onClick={() => update(empty)}>Xóa bộ lọc</button>
        </div>
        {filtered.length ? (
          <div
            className="scroll"
            role="region"
            aria-label="Danh sách bản ghi"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  {headers.map((h) => (
                    <th scope="col" key={h}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.slice((page - 1) * f.size, page * f.size).map((r) => (
                  <tr key={r.id}>
                    {r.cells.map((x, i) => (
                      <td key={headers[i]} data-label={headers[i]}>
                        {x}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState>
            {rows.length ? "Không tìm thấy kết quả" : "Chưa có bản ghi"}
          </EmptyState>
        )}
        <div className="between flex-wrap p-4">
          <small>{filtered.length} bản ghi</small>
          <div className="row">
            <select
              aria-label="Số dòng"
              value={f.size}
              onChange={(e) => update({ size: +e.target.value })}
            >
              {[5, 10, 20, 50].map((n) => (
                <option value={n} key={n}>
                  {n} dòng
                </option>
              ))}
            </select>
            <button
              aria-label="Trang trước"
              disabled={page <= 1}
              onClick={() => update({ page: page - 1 })}
            >
              <ChevronLeft />
            </button>
            {page} / {pages}
            <button
              aria-label="Trang sau"
              disabled={page >= pages}
              onClick={() => update({ page: page + 1 })}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      {user && (
        <Modal title={"Tài khoản #" + user.user_id} close={close}>
          <h3>{user.full_name}</h3>
          {user.email} · {user.role}
          <AccountStatusBadge active={user.is_active} />
          <p>Ngày tạo · {date(user.created_at)}</p>
          {account(user)}
        </Modal>
      )}
      {related && (
        <Modal drawer title="Các lần kiểm tra" close={close}>
          {related.map((c) => (
            <div className="between flex-wrap" key={c.check_id}>
              {date(c.checked_at)}
              <RiskBadge n={risk(data, c)} />
              {link(c)}
            </div>
          ))}
        </Modal>
      )}
      {report && (
        <Modal drawer title={"Báo cáo #" + report.report_id} close={close}>
          <ReportStatusBadge s={report.status} />
          <p>
            {owner(report.user_id)} · {date(report.reported_at)}
          </p>
          <strong>{report.reason ?? missing}</strong>
          {check && (
            <>
              <RiskSummary c={check} />
              {link(check)}
            </>
          )}
          {mapReportStatus(report.status) === 1 && (
            <div className="row">
              {(["approved", "rejected"] as const).map((status, i) => {
                const label = i ? "Từ chối" : "Phê duyệt";
                return (
                  <button
                    key={status}
                    className={i ? "secondary-button" : "primary"}
                    onClick={() =>
                      ask({
                        label: label + " báo cáo #" + report.report_id,
                        command: {
                          action: "review",
                          body: { report_id: report.report_id, status },
                        },
                      })
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </Modal>
      )}
      {confirm && (
        <Modal title={confirm.label + "?"} close={() => ask(undefined)}>
          <div className="row">
            <button onClick={() => ask(undefined)}>Hủy</button>
            <button
              className="primary"
              disabled={busy}
              onClick={async () => {
                try {
                  await run(confirm.command);
                  toast.success("Đã cập nhật trạng thái");
                  close();
                  ask(undefined);
                } catch {
                  return;
                }
              }}
            >
              Xác nhận
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
export function Alerts() {
  const { alerts, run, busy } = useStore(),
    [filter, set] = useState(0);
  const rows = alerts.filter((a) => !filter || a.is_read === (filter === 2));
  return (
    <main className="wrap narrow stack alerts">
      <PageHeader
        title="Thông báo"
        desc="Cảnh báo liên quan đến các lần kiểm tra của bạn."
      />
      <Select
        labels={["Tất cả", "Chưa đọc", "Đã đọc"]}
        value={filter}
        change={set}
      />
      {!rows.length && <EmptyState />}
      <div className="alert-list">
        {rows.map((a) => (
          <article key={a.alert_id} className={a.is_read ? "read" : "unseen"}>
            <div className="between">
              <AlertBadge s={a.severity} />
              <small>{date(a.created_at)}</small>
            </div>
            <Link href={"/history/" + a.check_id} className="ink">
              {a.message} <ChevronRight aria-hidden />
            </Link>
            {a.is_read ? (
              <small>Đã đọc</small>
            ) : (
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() =>
                  run({ action: "read", body: { alert_id: a.alert_id } }).catch(
                    () => {},
                  )
                }
              >
                Đánh dấu đã đọc
              </button>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}
export function Settings() {
  const { data } = useStore();
  return (
    <main className="wrap stack settings">
      <PageHeader
        title="Cấu hình hệ thống"
        desc="PhishGuard – AI URL Detection · Chỉ đọc"
      />
      <Demo />
      <div className="box">
        <h3>Ngưỡng rủi ro</h3>
        <p>
          {mock ? "Chế độ mô phỏng" : "Chế độ API"} · Chưa hỗ trợ thay đổi
          ngưỡng hệ thống.
        </p>
      </div>
      <h2>Phiên bản mô hình</h2>
      <div className="grid lg:grid-cols-3 gap-4">
        {data.model_versions.map((m) => (
          <article className="box stack" key={m.model_id}>
            <h3>
              {m.model_name} · v{m.version}
            </h3>
            <small>
              {m.is_active ? "Đang hoạt động" : "Không hoạt động"} ·{" "}
              {m.algorithm}
            </small>
            {Object.entries({
              Accuracy: m.accuracy,
              Precision: m.precision_score,
              Recall: m.recall_score,
              F1: m.f1_score,
              "ROC AUC": m.roc_auc,
            }).map(([k, v]) => (
              <div key={k} className="between">
                {k}
                <strong>{percent(v)}</strong>
              </div>
            ))}
          </article>
        ))}
      </div>
    </main>
  );
}
