import type { Snapshot, Check } from "./types.ts";
export const mock = process.env.NEXT_PUBLIC_USE_MOCK !== "false";
export const examples = ["safe", "review", "danger"].map(
  (x) => "https://" + x + ".example.test",
);
export const missing = "Chưa có dữ liệu";
export const risks = ["Chưa xác định", "Chưa phát hiện nguy cơ", "Nghi ngờ", "Nguy hiểm"];
export const checks = [
  "Chưa xác định",
  "Hoàn tất",
  "Đang xử lý",
  "Thất bại",
  "Đang chờ",
];
export const reports = [
  "Chưa xác định",
  "Chờ xử lý",
  "Đã phê duyệt",
  "Đã từ chối",
];
const index = (v: string | undefined, keys: string[]) =>
  keys.indexOf(typeof v === "string" ? v.toLowerCase() : "") + 1;
export const mapRiskLevel = (v?: string) =>
  index(v, ["safe", "suspicious", "dangerous"]);
export const mapCheckStatus = (v?: string) =>
  index(v, ["completed", "processing", "failed", "pending"]);
export const mapReportStatus = (v?: string) =>
  index(v, ["pending", "approved", "rejected"]);
export const mapAccountStatus = (active: boolean) =>
  active ? "Đang hoạt động" : "Đã khóa";
export const mapAlertSeverity = (v: string) =>
  ["Thông báo", "Thông tin", "Cảnh báo", "Khẩn cấp"][
    index(v, ["info", "warning", "critical"])
  ];
export function percent(n: unknown) {
  if (
    typeof n !== "number" &&
    !(typeof n === "string" && /^\d+(\.\d+)?$/.test(n))
  )
    return missing;
  return +n >= 0 && +n <= 1
    ? (+n * 100).toLocaleString("vi-VN", { maximumFractionDigits: 2 }) + "%"
    : missing;
}
export function valid(s: string) {
  try {
    const u = new URL(s.trim());
    return (
      /^https?:\/\/[^/\s\\]+[^\s\\]*$/i.test(s.trim()) &&
      !u.username &&
      !u.password &&
      !!u.hostname &&
      u.hostname.length <= 255
    );
  } catch {
    return false;
  }
}
export const redacted = (s: string) =>
  mock && s.endsWith("[đã ẩn sau khi tải lại]");
export const mask = (s: string) =>
  s.replace(/(https?:\/\/)[^/]*@/i, "$1•••@").replace(/[?#].*$/, "?•••");
export const date = (s: string | null | undefined) =>
  s
    ? new Date(s).toLocaleString("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : missing;
export function day(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
// Snapshot được thay nguyên khối sau mỗi thao tác.
const bySnapshot = new WeakMap<
  Snapshot,
  Map<string, Snapshot["prediction_results"][number]>
>();
export function prediction(d: Snapshot, c: Check) {
  let byCheck = bySnapshot.get(d);
  if (!byCheck) {
    byCheck = new Map();
    for (const row of d.prediction_results) {
      const prev = byCheck.get(row.check_id);
      if (!prev || Date.parse(row.predicted_at) > Date.parse(prev.predicted_at))
        byCheck.set(row.check_id, row);
    }
    bySnapshot.set(d, byCheck);
  }
  return byCheck.get(c.check_id);
}
export function risk(d: Snapshot, c: Check) {
  const p = prediction(d, c);
  return mapCheckStatus(c.status) === 1 &&
    percent(p?.phishing_probability) !== missing
    ? mapRiskLevel(p?.risk_level)
    : 0;
}
export function explanation(x: unknown) {
  return Array.isArray(x)
    ? x.filter(
        (a): a is { label: string; value: number } =>
          typeof a?.label === "string" && Number.isFinite(a.value),
      )
    : [];
}
export function visible(d: Snapshot) {
  const me = d.users.find((u) => u.user_id === d.current && u.is_active);
  const admin = me?.role === "admin";
  const list = [
    ...new Map(
      d.url_checks
        .filter((c) => admin || c.user_id === (me?.user_id ?? null))
        .map((c) => [c.check_id, c]),
    ).values(),
  ].sort((a, b) => Date.parse(b.checked_at) - Date.parse(a.checked_at));
  return {
    me,
    admin,
    list,
    alerts: d.alerts.filter((a) => a.user_id === me?.user_id),
  };
}

export function evidence(data: Snapshot, c: Check) {
  const values = data.url_features.find(x => x.check_id === c.check_id)?.feature_values;
  const row = values && typeof values === "object" ? values as Record<string, unknown> : {};
  const label = (value: unknown) => {
    switch (value) {
      case "hit": return "Trùng URL trong danh sách";
      case "miss": return "Không trùng trong danh sách";
      case "partial": return "Không trùng trong phần dữ liệu đọc được";
      case "expired": return "Dữ liệu quá hạn";
      case "invalid": return "Sai định dạng dữ liệu";
      case "empty": return "Tệp không có bản ghi";
      case "unavailable": return "Nguồn chưa khả dụng";
      case "missing": return "Chưa nạp dữ liệu";
      default: return "Chưa đối chiếu";
    }
  };
  return {
    hit: row.team === "hit" || row.phishtank === "hit" || row.openphish === "hit",
    openphish: label(row.openphish),
    team: label(row.team),
    phishtank: label(row.phishtank),
  };
}
