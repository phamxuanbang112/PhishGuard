import { fields } from "./fields.ts";
import type { Snapshot, Service } from "./types.ts";
import { percent, missing } from "./map.ts";

const invalid = (): never => {
  throw Error("Dữ liệu trả về không hợp lệ.");
};
function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function id(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9]{1,19}$/.test(value) &&
    BigInt(value) <= 9223372036854775807n
  );
}
function matches(spec: string, value: unknown) {
  if (value === null) return spec.endsWith("?");
  if (value === undefined) return false;
  const type = spec.replace(/\?$/, "");
  if (type === "bigint") return id(value);
  if (type === "boolean") return typeof value === "boolean";
  if (type === "integer")
    return (
      typeof value === "number" &&
      Number.isInteger(value) &&
      value >= -2147483648 &&
      value <= 2147483647
    );
  if (type.startsWith("numeric")) return percent(value) !== missing;
  if (type === "jsonb") return true; // parsed JSON, interpreted only by the field-specific adapter
  if (typeof value !== "string") return false;
  if (type === "timestamptz")
    return (
      Number.isFinite(Date.parse(value)) && /(Z|[+-]\d\d:?\d\d)$/i.test(value)
    );
  if (type.startsWith("varchar"))
    return Array.from(value).length <= Number(type.slice(8, -1));
  return type === "text";
}
// Chỉ chuyển các trường DTO đã kiểm tra qua ranh giới service.
export function parseSnapshot(raw: unknown): Snapshot {
  if (!object(raw) || !(raw.current === null || id(raw.current)))
    return invalid();
  const result: Record<string, unknown> = { current: raw.current };
  for (const [table, columns] of Object.entries(fields)) {
    const rows = raw[table];
    if (!Array.isArray(rows)) return invalid();
    result[table] = rows.map((row: unknown) => {
      if (!object(row)) return invalid();
      return Object.fromEntries(
        Object.entries(columns).map(([key, spec]) => {
          if (!matches(spec, row[key])) return invalid();
          return [key, row[key]];
        }),
      );
    });
  }
  const data = result as unknown as Snapshot;
  if (
    data.current !== null &&
    !data.users.some(
      (u) =>
        u.user_id === data.current &&
        u.is_active &&
        ["admin", "user"].includes(u.role),
    )
  )
    return invalid();
  return data;
}
export function parseResponse(
  raw: unknown,
  action: string,
): Awaited<ReturnType<Service>> {
  if (!object(raw)) return invalid();
  const data = parseSnapshot(raw.data);
  if (action === "login" && !data.current) return invalid();
  if (action === "check") {
    const check_id = raw.check_id;
    if (
      !id(check_id) ||
      !data.url_checks.some(
        (c) => c.check_id === check_id && c.user_id === data.current,
      )
    )
      return invalid();
    return { data, check_id };
  }
  return { data };
}
