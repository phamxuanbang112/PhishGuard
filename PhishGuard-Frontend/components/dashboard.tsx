"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import {
  Users,
  ScanLine,
  Flag,
  ShieldX,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useStore } from "./store";
import { day, risk, mapReportStatus, risks, mask } from "@/lib/map";
import { Recent, PageHeader, EmptyState } from "./ui";
const Charts = dynamic(() => import("./charts"), {
  ssr: false,
  loading: () => <div className="box h-80 animate-pulse" />,
});
export function Dashboard() {
  const { me, data, admin, list } = useStore(),
    [range, set] = useState("7");
  function past(n: number) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return day(d);
  }
  const [from, start] = useState(past(6)),
    [to, end] = useState(past(0));
  const min = range === "0" ? from || past(6) : past(+range - 1),
    max = range === "0" ? to || past(0) : past(0);
  function inside(s: string) {
    const t = day(new Date(s));
    return t >= min && t <= max;
  }
  const filtered = list.filter((c) => inside(c.checked_at)),
    counts = risks.map(() => 0);
  const totals: Record<string, number> = {};
  const sparse = Date.parse(max) - Date.parse(min) >= 366 * 86400000;
  for (
    const t = new Date(min + "T12:00");
    !sparse && day(t) <= max;
    t.setDate(t.getDate() + 1)
  )
    totals[day(t)] = 0;
  for (const c of filtered) {
    counts[risk(data, c)]++;
    const k = day(new Date(c.checked_at));
    totals[k] = (totals[k] ?? 0) + 1;
  }
  const pending = data.phishing_reports.filter(
      (r) => mapReportStatus(r.status) === 1 && inside(r.reported_at),
    ),
    model = data.model_versions.find((m) => m.is_active);
  const labels = admin
    ? ["Tổng người dùng", "Lượt kiểm tra", "URL nguy hiểm", "Báo cáo chờ xử lý"]
    : ["Lượt kiểm tra", "Chưa phát hiện nguy cơ", "URL nghi ngờ", "URL nguy hiểm"];
  return (
    <main className="wrap stack">
      <PageHeader
        title={admin ? "Tổng quan hệ thống" : "Xin chào, " + me?.full_name}
        desc={
          admin
            ? "Theo dõi các lượt kiểm tra và báo cáo trong kỳ."
            : "Theo dõi mức độ rủi ro của các đường dẫn bạn đã kiểm tra."
        }
        scan={!admin}
      />
      <div className="row flex-wrap period">
        <select
          aria-label="Khoảng thời gian"
          value={range}
          onChange={(e) => set(e.target.value)}
        >
          {[7, 30, 90, 0].map((n) => (
            <option value={n} key={n}>
              {n ? n + " ngày qua" : "Tùy chọn"}
            </option>
          ))}
        </select>
        {range === "0" && (
          <>
            <input
              type="date"
              aria-label="Từ ngày"
              max={to}
              value={from}
              onChange={(e) => start(e.target.value)}
            />
            <input
              type="date"
              aria-label="Đến ngày"
              min={from}
              value={to}
              onChange={(e) => end(e.target.value)}
            />
          </>
        )}
        <small>
          {min.split("-").reverse().join("/")} –{" "}
          {max.split("-").reverse().join("/")}
        </small>
      </div>
      {min > max && (
        <p role="alert">Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.</p>
      )}
      <section className="metrics box">
        {labels.map((l, i) => {
          const Icon = (
            admin
              ? [Users, ScanLine, ShieldX, Flag]
              : [ScanLine, ShieldCheck, TriangleAlert, ShieldX]
          )[i];
          return (
            <article className="kpi" key={l}>
              <div className="between">
                {l}
                <Icon className={"r" + (admin ? [0, 0, 3, 2][i] : i)} />
              </div>
              <b>
                {
                  (admin
                    ? [
                        data.users.length,
                        filtered.length,
                        counts[3],
                        pending.length,
                      ]
                    : [filtered.length, ...counts.slice(1)])[i]
                }
              </b>
            </article>
          );
        })}
      </section>
      {filtered.length ? (
        <Charts totals={totals} counts={counts} sparse={sparse} />
      ) : (
        <EmptyState>
          Chưa có lượt kiểm tra trong khoảng thời gian này.
        </EmptyState>
      )}
      <section className={admin ? "split" : ""}>
        <Recent list={filtered.slice(0, 5)} />
        {admin && (
          <div className="stack">
            <div className="box">
              <div className="between">
                <h3>Chờ duyệt</h3>
                <Link className="ink" href="/admin/reports">
                  Quản lý báo cáo
                </Link>
              </div>
              {pending.slice(0, 4).map((r) => (
                <p className="line" key={r.report_id}>
                  #{r.report_id} ·{" "}
                  {mask(
                    list.find((c) => c.check_id === r.check_id)?.original_url ||
                      "",
                  )}
                </p>
              ))}
              {!pending.length && <EmptyState />}
            </div>
            {model && (
              <Link className="box" href="/admin/settings">
                <small>Mô hình đang hoạt động</small>
                <h3>
                  {model.model_name} · v{model.version}
                </h3>
                {model.algorithm}
              </Link>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
