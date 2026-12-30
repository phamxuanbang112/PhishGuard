"use client";
import {
  useContext,
  createContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import { service } from "@/services";
import { visible } from "@/lib/map";
import type { Snapshot, Service, Check } from "@/lib/types";
import { toast } from "sonner";
const Store = createContext<
  | (ReturnType<typeof visible> & {
      data: Snapshot;
      run: Service;
      busy: boolean;
      guestReport: Check | undefined;
    })
  | null
>(null);
export const useStore = () => useContext(Store)!;
export function LoadingSkeleton() {
  return (
    <div className="loading-view" role="status">
      <div className="logo">
        <span />
        PhishGuard
      </div>
      <div className="loading-lines" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <small>Đang tải dữ liệu…</small>
    </div>
  );
}
export function Provider({ children }: { children: ReactNode }) {
  const [guestReport, carry] = useState<Check>();
  const [data, set] = useState<Snapshot>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    service({ action: "session", body: null })
      .then((r) => set(r.data))
      .catch((e) => fail(e.message));
  }, []);
  const run: Service = async (c) => {
    wait(true);
    try {
      const r = await service(c);
      if (c.action === "login" && !data?.current) {
        const id = new URLSearchParams(location.search).get("report");
        carry(
          data?.url_checks.find((x) => x.check_id === id && x.user_id === null),
        );
      } else if (["login", "logout", "reset", "report"].includes(c.action))
        carry(undefined);
      set(r.data);
      return r;
    } catch (e) {
      toast.error((e as Error).message);
      throw e;
    } finally {
      wait(false);
    }
  };
  if (error)
    return (
      <main className="wrap py-24">
        <h1>PhishGuard</h1>
        <p role="alert">{error}</p>
        <button className="primary" onClick={() => location.reload()}>
          Thử lại
        </button>
      </main>
    );
  return data ? (
    <Store.Provider value={{ data, run, busy, guestReport, ...visible(data) }}>
      {children}
    </Store.Provider>
  ) : (
    <LoadingSkeleton />
  );
}
