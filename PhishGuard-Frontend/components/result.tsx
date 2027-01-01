"use client";
import { useState, useEffect } from "react";
import { Online } from "./online";
import { combinedRisk, type Reports } from "@/lib/online";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Flag, ScanLine, ArrowLeft, Globe2, ChevronDown } from "lucide-react";
import { useStore } from "./store";
import { Demo, ErrorState } from "./shell";
import { RiskIcon, RiskMeter, descriptions, tips } from "./risk";
import {
  date,
  explanation,
  evidence,
  missing,
  percent,
  prediction,
  risk,
  risks,
  mock,
  redacted,
} from "@/lib/map";
import type { Features, Check } from "@/lib/types";
import { UrlDisplay, ProcessingStatusBadge } from "./ui";
const groups: Record<string, Partial<Record<keyof Features, string>>> = {
  "Cấu trúc URL": {
    url_length: "Độ dài URL",
    domain_length: "Độ dài tên miền",
    path_length: "Độ dài đường dẫn",
    query_length: "Độ dài truy vấn",
    subdomain_count: "Số tên miền phụ",
  },
  "Ký tự": {
    dot_count: "Dấu chấm",
    hyphen_count: "Gạch nối",
    underscore_count: "Gạch dưới",
    at_symbol_count: "Ký tự @",
    slash_count: "Dấu gạch chéo",
    digit_count: "Chữ số",
    digit_ratio: "Tỷ lệ chữ số",
    domain_hyphen_count: "Gạch nối trong tên miền",
  },
  "Dấu hiệu cần chú ý": {
    has_ip: "Sử dụng địa chỉ IP",
    has_at_symbol: "Có ký tự @",
    keyword_count: "Số từ khóa",
    suspicious_keyword_count: "Số từ khóa đáng ngờ",
    has_suspicious_keyword: "Có từ khóa đáng ngờ",
    has_https: "Sử dụng HTTPS",
  },
};
export function RiskSummary({ c }: { c: Check }) {
  return <CurrentRisk key={c.check_id} c={c} />;
}
function CurrentRisk({ c }: { c: Check }) {
  const [reports,setReports] = useState<Reports>({});
  const [until,setUntil] = useState(0);
  function change(value:Reports) {
    const fresh:Reports = {};
    let seconds = 600;
    for(const k of ["google","vt"] as const){
      const row=value[k];
      if(!row) continue;
      if(row.seconds!=null && row.seconds<=12) fresh[k]={state:"stale"};
      else {
        fresh[k]=row;
        seconds=Math.min(seconds,row.seconds??600);
      }
    }
    setUntil(Date.now()+(seconds-12)*1000);
    setReports(fresh);
  }
  useEffect(()=>{
    if(!until) return;
    const expire=()=>{if(Date.now()>=until){setReports({});setUntil(0);}};
    const timer=setTimeout(expire,Math.max(0,until-Date.now())+50);
    document.addEventListener("visibilitychange",expire);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",expire);};
  },[until]);
  const { data, me, admin } = useStore(),
    p = prediction(data, c),
    sources = evidence(data, c),
    base = risk(data, c),
    n = combinedRisk(base,reports);
  return (
    <>
    <article className={"box summary r" + n}>
      <div className="row">
        <RiskIcon n={n} />
        <div>
          <h1>{n ? risks[n] : "Chưa có kết quả"}</h1>
          {n > 0 && <p>{n>base ? "Nguồn trực tuyến cho thấy URL có thể gây hại." : descriptions[n]}</p>}
          {reports.google?.state==="hit" && <p>Trang này có thể đánh cắp thông tin hoặc phát tán phần mềm có hại.
            Cảnh báo có thể sai hoặc bỏ sót. <a href="https://developers.google.com/safe-browsing/v4/advisory" target="_blank" rel="noreferrer">Advisory provided by Google</a> · <a href="https://apwg.org/" target="_blank" rel="noreferrer">Tìm hiểu về lừa đảo</a></p>}
          {n>base && <small>Mức đã lưu trước đối chiếu · {risks[base]}</small>}
        </div>
      </div>
      <div className="target">
        <div className="row domain">
          <Globe2 />
          {c.domain ?? missing}
        </div>
        <UrlDisplay s={c.original_url} />
      </div>
      <section className="stack">
        <h3>Đối chiếu URL tại thời điểm kiểm tra</h3>
        <p>Danh sách của nhóm · {sources.team}</p>
        <p>OpenPhish · {sources.openphish}</p>
        <p>PhishTank · {sources.phishtank}</p>
        {sources.hit && <strong>URL trùng danh sách cảnh báo. Kết quả này được ưu tiên hơn điểm dự đoán.</strong>}
      </section>
      {!sources.hit && n===base && data.model_versions.some(
        (m) => m.model_id === p?.model_id && m.algorithm === "rules",
      ) && (
        <strong role="note">
          Quy tắc thử nghiệm · Phần trăm là điểm quy tắc, không phải xác suất AI.
        </strong>
      )}
      {!sources.hit && n===base && <RiskMeter n={n} value={n ? p?.phishing_probability : null} />}
      <div className="advice">
        <strong>{tips[n]}</strong>
        {n === 3 && <p>Hãy đóng trang nếu bạn đã mở liên kết này.</p>}
        {n === 2 && (
          <p>Đối chiếu tên miền với địa chỉ chính thức của tổ chức.</p>
        )}
      </div>
    </article>
    {!mock && me && !admin && c.user_id===me.user_id &&
      <Online id={c.check_id} url={c.normalized_url} reports={reports} change={change}/>}
    {!mock && !me && <p>Đăng nhập rồi kiểm tra lại để dùng Google Safe Browsing và VirusTotal.</p>}
    </>
  );
}
export function Result() {
  const { id } = useParams(),
    { list, data, admin, me } = useStore(),
    c = list.find((x) => x.check_id === id);
  if (!c) return <ErrorState code="404" title="Không tìm thấy lượt kiểm tra" />;
  const p = prediction(data, c),
    f = data.url_features.find((x) => x.check_id === id),
    m = data.model_versions.find((x) => x.model_id === p?.model_id),
    shap = explanation(p?.shap_explanation);
  return (
    <main className="wrap narrow stack analysis">
      <div className="between flex-wrap">
        <h2>Kết quả phân tích #{id}</h2>
        <Demo />
      </div>
      {mock && (
        <small>
          Kịch bản minh họa, không dùng để quyết định truy cập URL thực.
        </small>
      )}
      <RiskSummary c={c} />
      <div className="row flex-wrap result-actions">
        <Link className="primary" href="/check-url">
          <ScanLine />
          Kiểm tra URL khác
        </Link>
        {!admin && (
          <Link
            className="secondary-button"
            href={
              !me && redacted(c.original_url)
                ? "/report"
                : "/report?check=" + id
            }
          >
            <Flag />
            Báo cáo lừa đảo
          </Link>
        )}
        {me && (
          <Link className="row" href={admin ? "/admin/history" : "/history"}>
            <ArrowLeft />
            Lịch sử
          </Link>
        )}
      </div>
      <section className="box stack url-info">
        <div className="between flex-wrap">
          <h3>Thông tin URL</h3>
          <ProcessingStatusBadge s={c.status} />
        </div>
        <div>
          <small>URL chuẩn hóa</small>
          <UrlDisplay s={c.normalized_url} />
        </div>
        <p>Thời gian kiểm tra · {date(c.checked_at)}</p>
      </section>
      <h2 className="features-title">Phân tích đặc trưng</h2>
      <p>
        Không thể kết luận từ một đặc trưng riêng lẻ. HTTPS không bảo đảm trang
        web an toàn.
      </p>
      <div className="grid md:grid-cols-3 gap-4">
        {Object.entries(groups).map(([title, fields]) => (
          <section className="box" key={title}>
            <h3>{title}</h3>
            {Object.entries(fields).map(([k, label]) => {
              const v = f?.[k as keyof Features];
              return (
                <div key={k} className="line between">
                  <span>{label}</span>
                  <strong>
                    {v == null
                      ? missing
                      : typeof v === "boolean"
                        ? v
                          ? "Có"
                          : "Không"
                        : k === "digit_ratio"
                          ? percent(v)
                          : String(v)}
                  </strong>
                </div>
              );
            })}
          </section>
        ))}
      </div>
      <section className="box stack">
        <h3>Giải thích AI · SHAP</h3>
        {shap.length ? (
          shap.map(({ label, value }, i) => (
            <div key={i} className="between">
              <span>{label}</span>
              <b>
                {value > 0 ? "+" : ""}
                {value.toLocaleString("vi-VN")}
              </b>
            </div>
          ))
        ) : (
          <p>{missing}</p>
        )}
        {mock && shap.length > 0 && (
          <small>
            Trong ví dụ này, giá trị dương làm tăng dự đoán phishing, giá trị âm
            làm giảm dự đoán.
          </small>
        )}
      </section>
      <details className="box">
        <summary className="between">
          Chi tiết kỹ thuật
          <ChevronDown />
        </summary>
        {[
          ["Mô hình", m?.model_name],
          ["Phiên bản", m?.version],
          ["Thuật toán", m?.algorithm],
          ["Nhãn riêng của bộ dự đoán", p?.predicted_label],
          ["Điểm riêng của bộ dự đoán", percent(p?.phishing_probability)],
          ["Thời gian dự đoán", date(p?.predicted_at)],
          ["Ngưỡng phân loại", percent(p?.threshold_used)],
          ["Ngưỡng thấp", percent(p?.risk_threshold_low)],
          ["Ngưỡng cao", percent(p?.risk_threshold_high)],
          [
            "Vector đặc trưng",
            f?.feature_values == null
              ? missing
              : JSON.stringify(f.feature_values),
          ],
        ].map(([k, v]) => (
          <div key={k} className="between line">
            <span>{k}</span>
            <code>{v ?? missing}</code>
          </div>
        ))}
      </details>
    </main>
  );
}
