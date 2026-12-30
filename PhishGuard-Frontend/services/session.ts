import type { Snapshot } from "../lib/types.ts";
import { parseSnapshot } from "../lib/adapter.ts";
import { examples, redacted } from "../lib/map.ts";

export const fixture = { users: 24, checks: 240, reports: 19 } as const;
const key = "pg-demo-1";
let active: Snapshot | undefined;
// Khi không thể dùng sessionStorage, demo vẫn chạy trong bộ nhớ của trang.
export function loadSession(seed: () => Snapshot, reset: boolean) {
  if (reset) {
    active = undefined;
    return seed();
  }
  if (active) return structuredClone(active);
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) return parseSnapshot(JSON.parse(saved));
  } catch {
    /* Phiên hỏng hoặc đã hết hạn. */
  }
  return seed();
}

export function saveSession(data: Snapshot) {
  active = data;
  const copy = structuredClone(data);
  for (const u of copy.users) {
    if (Number(u.user_id) > fixture.users) {
      u.full_name = "Người dùng " + u.user_id;
      u.email = "account-" + u.user_id + "@example.invalid";
    }
  }
  for (const c of copy.url_checks) {
    if (Number(c.check_id) <= fixture.checks) continue;
    // Không ghi đường dẫn, truy vấn, fragment hoặc thông tin đăng nhập người dùng nhập.
    if (!/^https?:\/\//i.test(c.original_url) || redacted(c.original_url))
      continue;
    const u = new URL(c.original_url);
    const domain =
      u.hostname.endsWith(".example.test") || u.hostname === "example.com"
        ? u.hostname
        : null;
    const url = domain ? u.protocol + "//" + domain : "";
    if (!examples.includes(c.original_url) && c.original_url !== url) {
      c.original_url = (url || "URL") + " [đã ẩn sau khi tải lại]";
      c.normalized_url = c.original_url;
      c.domain = domain;
      const a = copy.alerts.find((a) => a.check_id === c.check_id);
      if (a && !domain) a.message = "Cần xem lại kết quả #" + c.check_id;
    }
  }
  for (const r of copy.phishing_reports) {
    if (Number(r.report_id) > fixture.reports && r.reason)
      r.reason = r.reason.replace(
        /https?:\/\/\S+|\S+@\S+|\b(?:password|token|secret|otp|key|code|pin)\s*[:=]\s*\S+|\d{6,}/gi,
        "•••",
      );
  }
  try {
    sessionStorage.setItem(key, JSON.stringify(copy));
  } catch {
    /* Chỉ duy trì phiên trong bộ nhớ. */
  }
}

// Dữ liệu mẫu hệ thống chỉ đến UI quản trị. Khách chỉ xem lượt tự tạo trong tab.
export function scopeSession(data: Snapshot): Snapshot {
  const me = data.users.find((u) => u.user_id === data.current && u.is_active);
  if (me?.role === "admin") return data;
  const url_checks = data.url_checks.filter((c) =>
    me
      ? c.user_id === me.user_id
      : c.user_id === null && Number(c.check_id) > fixture.checks,
  );
  const ids = new Set(url_checks.map((c) => c.check_id));
  return {
    ...data,
    users: me ? [me] : [],
    url_checks,
    url_features: data.url_features.filter((f) => ids.has(f.check_id)),
    prediction_results: data.prediction_results.filter((p) =>
      ids.has(p.check_id),
    ),
    phishing_reports: data.phishing_reports.filter(
      (r) => r.user_id === me?.user_id && ids.has(r.check_id),
    ),
    alerts: data.alerts.filter(
      (a) => a.user_id === me?.user_id && ids.has(a.check_id),
    ),
  };
}
