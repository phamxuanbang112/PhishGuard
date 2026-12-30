import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
} from "recharts";
import { ChevronDown } from "lucide-react";
import { risks } from "@/lib/map";
export default function Charts({
  totals,
  counts,
  sparse,
}: {
  totals: Record<string, number>;
  counts: number[];
  sparse: boolean;
}) {
  const animate =
    typeof window !== "undefined" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rows = Object.keys(totals)
    .sort()
    .map((k) => ({ day: k.split("-").reverse().join("/"), value: totals[k] }));
  const slices = counts
    .map((value, i) => ({
      value,
      name: risks[i],
      fill: "var(--chart" + i + ")",
    }))
    .filter((s) => s.value);
  const style = {
    background: "var(--surface)",
    borderColor: "var(--border)",
    borderRadius: 10,
    color: "var(--text)",
  };
  return (
    <section className="split charts">
      <article className="box">
        <h3>Xu hướng kiểm tra</h3>
        <small className="mb-5">
          {sparse
            ? "Chỉ hiển thị các ngày có lượt kiểm tra"
            : "Lượt kiểm tra theo ngày"}
        </small>
        <ResponsiveContainer width="100%" height={225}>
          <AreaChart data={rows} margin={{ right: 14, top: 10 }}>
            <defs>
              <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="var(--primary)" stopOpacity=".25" />
                <stop offset="1" stopColor="var(--primary)" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--border)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="day"
              tickFormatter={(x) => (sparse ? x : x.slice(0, 5))}
              minTickGap={20}
              tick={{ fill: "var(--secondary)", fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              width={30}
              allowDecimals={false}
              tick={{ fill: "var(--secondary)", fontSize: 12 }}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip contentStyle={style} />
            <Area
              name="Lượt kiểm tra"
              type="monotone"
              dataKey="value"
              stroke="var(--primary)"
              strokeWidth={2.5}
              fill="url(#fade)"
              dot={
                rows.length <= 14
                  ? { r: 3.5, strokeWidth: 2, fill: "var(--surface)" }
                  : false
              }
              activeDot={{ r: 5 }}
              isAnimationActive={animate}
              animationDuration={420}
            />
          </AreaChart>
        </ResponsiveContainer>
        <details>
          <summary className="row">
            Bảng số liệu
            <ChevronDown />
          </summary>
          {rows.map((r) => (
            <div className="between" key={r.day}>
              {r.day}
              <b>{r.value}</b>
            </div>
          ))}
        </details>
      </article>
      <article className="box">
        <h3>Phân bố rủi ro</h3>
        <div className="distribution">
          <div className="donut">
            <div aria-hidden="true">
              <b>{counts.reduce((sum, x) => sum + x, 0)}</b>
              <small>lượt</small>
            </div>
            <ResponsiveContainer width="100%" height={178}>
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  innerRadius={61}
                  isAnimationActive={animate}
                  animationDuration={420}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                />
                <Tooltip
                  contentStyle={style}
                  itemStyle={{ color: "var(--text)" }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="legend">
            {slices.map((s) => (
              <div className="between my-1" key={s.name}>
                <span className="row">
                  <i style={{ background: s.fill }} />
                  {s.name}
                </span>
                <b>{s.value}</b>
              </div>
            ))}
          </div>
        </div>
      </article>
    </section>
  );
}
