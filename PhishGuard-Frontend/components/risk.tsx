import { ShieldCheck, TriangleAlert, ShieldX, CircleHelp } from "lucide-react";
import { percent, risks, missing } from "@/lib/map";
export const descriptions = [
  "Chưa có kết quả",
  "Chưa phát hiện dấu hiệu lừa đảo đáng kể từ kết quả phân tích hiện tại.",
  "Đường dẫn có một số dấu hiệu bất thường.",
  "Đường dẫn có nguy cơ lừa đảo cao.",
];
export const tips = [
  "Vui lòng kiểm tra lại sau.",
  "Kết quả không bảo đảm an toàn tuyệt đối. Hãy kiểm tra lại tên miền.",
  "Xác minh nguồn gửi trước khi truy cập.",
  "Không truy cập và không nhập thông tin cá nhân.",
];
export function RiskIcon({ n }: { n: number }) {
  const Icon = [CircleHelp, ShieldCheck, TriangleAlert, ShieldX][n];
  return <Icon />;
}
export function RiskBadge({ n }: { n: number }) {
  return (
    <span className={"tag r" + n}>
      <RiskIcon n={n} />
      {risks[n]}
    </span>
  );
}
export function RiskMeter({ n, value }: { n: number; value: unknown }) {
  return (
    <div className={"meter r" + n}>
      <div className="between">
        <strong>Điểm của bộ dự đoán</strong>
        <b>{percent(value)}</b>
      </div>
      <div>
        {percent(value) !== missing && (
          <i style={{ width: Number(value) * 100 + "%" }} />
        )}
      </div>
    </div>
  );
}
