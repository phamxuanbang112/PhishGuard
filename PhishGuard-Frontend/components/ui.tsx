"use client";
import Link from "next/link";
import {
  Copy,
  Inbox,
  ChevronRight,
  ScanLine,
  CheckCircle,
  Clock,
  AlertCircle,
  Lock,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { useState, type ReactNode } from "react";
import {
  redacted,
  date,
  mask,
  risk,
  mapCheckStatus,
  mapReportStatus,
  mapAccountStatus,
  mapAlertSeverity,
  reports,
  checks,
} from "@/lib/map";
import type { Check } from "@/lib/types";
import { useStore } from "./store";
import { RiskBadge } from "./risk";
export function EmptyState({
  children = "Chưa có dữ liệu",
}: {
  children?: ReactNode;
}) {
  return (
    <p className="center empty" role="status">
      <Inbox className="mx-auto mb-3" />
      {children}
    </p>
  );
}
export function PageHeader({
  title,
  desc,
  scan = false,
}: {
  title: string;
  desc: string;
  scan?: boolean;
}) {
  return (
    <div className="between flex-wrap page-title">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {scan && (
        <Link href="/check-url" className="primary">
          <ScanLine />
          Kiểm tra URL
        </Link>
      )}
    </div>
  );
}
export function CopyButton({ s }: { s: string }) {
  if (redacted(s)) return null;
  return (
    <button
      title="Sao chép URL đầy đủ"
      aria-label="Sao chép URL đầy đủ"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(s);
          toast.success("Đã sao chép URL");
        } catch {
          toast.error("Không thể sao chép. Hãy chọn văn bản.");
        }
      }}
    >
      <Copy />
    </button>
  );
}
export function UrlDisplay({ s }: { s: string }) {
  const [full, set] = useState(false);
  return (
    <div>
      <code>{full ? s : mask(s)}</code>
      {mask(s) !== s && (
        <button onClick={() => set(!full)}>
          {full ? "Thu gọn" : "Xem đầy đủ"}
        </button>
      )}
      <CopyButton s={s} />
    </div>
  );
}
export function Recent({ list }: { list: Check[] }) {
  const { data, admin } = useStore();
  return (
    <div className="box">
      <div className="between mb-4">
        <h3>Kiểm tra gần đây</h3>
        <Link className="ink" href={admin ? "/admin/history" : "/history"}>
          Xem tất cả
        </Link>
      </div>
      {list.length ? (
        list.map((c) => (
          <Link
            key={c.check_id}
            className="between line"
            href={(admin ? "/result/" : "/history/") + c.check_id}
          >
            <div className="min-w-0">
              <strong>{c.domain || mask(c.original_url)}</strong>
              <small>{date(c.checked_at)}</small>
            </div>
            <RiskBadge n={risk(data, c)} />
            <ChevronRight />
          </Link>
        ))
      ) : (
        <EmptyState />
      )}
    </div>
  );
}
function Status({ n, text }: { n: number; text: string }) {
  const Icon = [Info, CheckCircle, Clock, AlertCircle, Lock][n];
  return (
    <span className={"tag r" + n}>
      <Icon />
      {text}
    </span>
  );
}
export function ProcessingStatusBadge({ s }: { s: string }) {
  const i = mapCheckStatus(s);
  return <Status n={[0, 1, 2, 3, 2][i]} text={checks[i]} />;
}
export function ReportStatusBadge({ s }: { s: string }) {
  const i = mapReportStatus(s);
  return <Status n={[0, 2, 1, 3][i]} text={reports[i]} />;
}
export function AccountStatusBadge({ active }: { active: boolean }) {
  return <Status n={active ? 1 : 4} text={mapAccountStatus(active)} />;
}
export function AlertBadge({ s }: { s: string }) {
  return (
    <Status
      n={s === "critical" ? 3 : s === "warning" ? 2 : 0}
      text={mapAlertSeverity(s)}
    />
  );
}
