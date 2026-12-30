import type { Service, Snapshot } from "../lib/types.ts";
import { valid, examples } from "../lib/map.ts";
const now = () => new Date().toISOString();
import { loadSession, saveSession, scopeSession, fixture } from "./session.ts";
const credentials = new Map<string, string>();
function add(
  d: Snapshot,
  original_url: string,
  user_id = d.current,
  checked_at = now(),
  status = "completed",
  scenario = examples.indexOf(original_url.replace(/\/$/, "")) + 1 || 2,
) {
  const check_id = String(d.url_checks.length + 1),
    u = new URL(original_url),
    domain = u.hostname,
    s = original_url;
  d.url_checks.unshift({
    check_id,
    user_id,
    original_url,
    normalized_url: u.href,
    domain,
    checked_at,
    status,
  });
  if (status !== "completed") return check_id;
  const count = (r: RegExp) => s.match(r)?.length ?? 0,
    ip = /^(\d+\.){3}\d+$|^\[/.test(domain),
    words = count(/login|verify|gift|danger/gi);
  d.url_features.unshift({
    feature_id: check_id,
    check_id,
    created_at: checked_at,
    url_length: s.length,
    domain_length: domain.length,
    path_length: u.pathname.length,
    query_length: u.search.slice(1).length,
    dot_count: count(/\./g),
    hyphen_count: count(/-/g),
    underscore_count: count(/_/g),
    at_symbol_count: count(/@/g),
    slash_count: count(/\//g),
    digit_count: count(/\d/g),
    digit_ratio: +(count(/\d/g) / s.length).toFixed(6),
    subdomain_count: ip ? 0 : Math.max(domain.split(".").length - 2, 0),
    domain_hyphen_count: domain.split("-").length - 1,
    has_ip: ip,
    has_at_symbol: s.includes("@"),
    keyword_count: words + count(/account|shop/gi),
    suspicious_keyword_count: words,
    has_suspicious_keyword: !!words,
    has_https: u.protocol === "https:",
    feature_values: { segments: u.pathname.split("/").filter(Boolean).length },
  });
  d.prediction_results.unshift({
    prediction_id: check_id,
    check_id,
    model_id: "1",
    predicted_label: scenario === 3 ? "phishing" : "legitimate",
    phishing_probability: [0, 0.024, 0.465, 0.9325][scenario],
    risk_level: ["", "safe", "suspicious", "dangerous"][scenario],
    threshold_used: 0.5,
    risk_threshold_low: 0.3,
    risk_threshold_high: 0.7,
    shap_explanation: [
      { label: "Cấu trúc tên miền", value: [0, -0.32, 0.22, 0.43][scenario] },
      { label: "Độ dài URL", value: -0.08 },
    ],
    predicted_at: checked_at,
  });
  if (user_id && scenario > 1)
    d.alerts.unshift({
      alert_id: check_id,
      check_id,
      user_id,
      created_at: checked_at,
      alert_type: "url_check",
      message: "Cần xem lại kết quả của " + domain,
      severity: scenario === 3 ? "critical" : "warning",
      is_read: Number(check_id) % 5 === 0,
    });
  return check_id;
}
export function seed() {
  const ago = (i: number) => new Date(Date.now() - i * 3600000).toISOString();
  const d: Snapshot = {
    current: null,
    users: [],
    url_checks: [],
    phishing_reports: [],
    alerts: [],
    model_versions: [],
    prediction_results: [],
    url_features: [],
  };
  const names =
    "Minh Anh|Quốc Bảo|Thanh Hà|Vân Anh|Hoàng Nam|Tuấn Kiệt|Thu Trang|Gia Huy|Thanh Tâm|Bảo Ngọc|Khánh Linh|Hải Đăng".split(
      "|",
    );
  for (let i = 0; i < fixture.users; i++)
    d.users.push({
      user_id: String(i + 1),
      full_name: (i < 12 ? "Nguyễn " : "Trần ") + names[i % 12],
      role: i === 1 ? "admin" : "user",
      email: (["user", "admin"][i] ?? "user" + i) + "@example.test",
      is_active: i !== 9,
      created_at: ago(3000 - i * 45),
      updated_at: ago(500),
    });
  for (let i = 1; i <= 3; i++)
    d.model_versions.push({
      model_id: String(i),
      model_name: "PhishGuard URL",
      algorithm: "XGBoost",
      version: "1." + (4 - i),
      accuracy: null,
      precision_score: null,
      recall_score: null,
      f1_score: null,
      roc_auc: null,
      is_active: i === 1,
      created_at: ago(3500 * i),
    });
  for (let i = fixture.checks - 1; i >= 0; i--) {
    const k = [1, 2, 1, 3, 1, 1, 2, 3, 1, 1, 2][i % 11],
      date = ago(0.1 + i * i * 0.037);
    const id = add(
      d,
      i % 4 === 0
        ? examples[k - 1]
        : "https://" +
            ["docs", "shop", "news", "account", "login", "mail", "verify"][
              i % 7
            ] +
            ".example.test/" +
            (i % 13),
      i % 3 === 0 || i === 1 ? "1" : i % 10 ? String(3 + (i % 22)) : null,
      date,
      i % 41 === 4 ? "processing" : i % 39 === 6 ? "failed" : "completed",
      k,
    );
    if (i % 13 === 3)
      d.phishing_reports.unshift({
        report_id: String(d.phishing_reports.length + 1),
        check_id: id,
        user_id: d.url_checks[0].user_id,
        reason: [
          "Yêu cầu nhập lại mật khẩu qua email.",
          "Trang nhận thưởng yêu cầu chuyển tiền.",
          "Có dấu hiệu giả mạo trang đăng nhập.",
        ][i % 3],
        status: i < 90 ? "pending" : i % 2 ? "approved" : "rejected",
        reported_at: date,
        reviewed_at: i < 90 ? null : ago(i),
      });
  }
  return d;
}
export const demo: Service = async ({ action, body }) => {
  await new Promise((r) => setTimeout(r, action === "check" ? 900 : 180));
  const data = loadSession(seed, action === "reset");
  const me = data.users.find((u) => u.user_id === data.current && u.is_active);
  if (["account", "review"].includes(action) && me?.role !== "admin")
    throw Error("Không có quyền.");
  if (["read", "report"].includes(action) && me?.role !== "user")
    throw Error("Không có quyền.");
  let check_id: string | undefined;
  switch (action) {
    case "reset":
      credentials.clear();
      break;
    case "login": {
      const u = data.users.find((u) => u.email === body.email);
      if (
        !u ||
        body.password !==
          (credentials.get(body.email) ??
            (Number(u.user_id) <= fixture.users ? "Demo1234" : undefined))
      )
        throw Error("Email hoặc mật khẩu không đúng.");
      if (!u.is_active) throw Error("Tài khoản đã bị khóa.");
      data.current = u.user_id;
      break;
    }
    case "register":
      if (data.users.some((u) => u.email === body.email))
        throw Error("Email đã được đăng ký.");
      credentials.set(body.email, body.password);
      data.users.push({
        user_id: String(data.users.length + 1),
        email: body.email,
        full_name: body.full_name,
        role: "user",
        is_active: true,
        created_at: now(),
        updated_at: now(),
      });
      break;
    case "logout":
      data.current = null;
      break;
    case "check":
      if (!valid(body.original_url)) throw Error("URL không hợp lệ.");
      if (body.original_url === "https://error.example.test")
        throw Error("Lỗi dịch vụ mô phỏng. Vui lòng thử lại.");
      if (body.original_url === "https://timeout.example.test")
        throw Error("Hết thời gian chờ. Hãy thử lại.");
      check_id = add(data, body.original_url);
      break;
    case "report":
      if (
        !me ||
        !data.url_checks.some(
          (c) => c.check_id === body.check_id && c.user_id === me.user_id,
        )
      )
        throw Error("Vui lòng kiểm tra lại URL.");
      data.phishing_reports.unshift({
        ...body,
        report_id: String(data.phishing_reports.length + 1),
        user_id: data.current,
        status: "pending",
        reported_at: now(),
        reviewed_at: null,
      });
      break;
    case "account": {
      const u = data.users.find((u) => u.user_id === body.user_id);
      if (!u || u === me) throw Error("Không thể cập nhật.");
      Object.assign(u, body, { updated_at: now() });
      break;
    }
    case "review": {
      const r = data.phishing_reports.find(
        (r) => r.report_id === body.report_id,
      );
      if (!r || r.status !== "pending")
        throw Error("Báo cáo không còn chờ duyệt.");
      Object.assign(r, body, { reviewed_at: now() });
      break;
    }
    case "read": {
      const alert = data.alerts.find(
        (a) => a.alert_id === body.alert_id && a.user_id === me?.user_id,
      );
      if (!alert) throw Error("Không tìm thấy thông báo.");
      alert.is_read = true;
      break;
    }
  }
  saveSession(data);
  return { data: scopeSession(data), check_id };
};
