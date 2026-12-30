import { mock, valid } from "../lib/map.ts";
import { parseResponse } from "../lib/adapter.ts";
import type { Service } from "../lib/types";
export const api: Service = async ({ action, body }) => {
  if (action === "reset") throw Error("Chỉ có thể đặt lại trong bản mô phỏng.");
  if (action === "check" && !valid(body.original_url))
    throw Error("URL không hợp lệ.");
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!base) throw Error("Chưa cấu hình địa chỉ API.");
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    throw Error("Mất kết nối mạng.");
  try {
    const response = await fetch(base + "/" + action, {
      method: body || action === "logout" ? "POST" : "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      throw Error(
        (
          {
            401: "Cần đăng nhập lại.",
            403: "Không có quyền truy cập.",
            404: "Không tìm thấy dữ liệu.",
          } as Record<number, string>
        )[response.status] || "Dịch vụ chưa sẵn sàng.",
      );
    return parseResponse(await response.json(), action);
  } catch (e) {
    if (e instanceof SyntaxError) throw Error("Phản hồi API không hợp lệ.");
    if (e instanceof DOMException) throw Error("Hết thời gian chờ API.");
    if (e instanceof TypeError) throw Error("Không kết nối được API.");
    throw e;
  }
};
export const service: Service = mock
  ? async (c) => (await import("./mock.ts")).demo(c)
  : api;
