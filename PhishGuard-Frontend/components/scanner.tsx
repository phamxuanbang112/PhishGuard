"use client";
import {
  Link2,
  Clipboard,
  X,
  ScanLine,
  Info,
  LoaderCircle,
} from "lucide-react";
import { useState, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mock, examples, valid, redacted } from "@/lib/map";
import { useStore } from "./store";
import { Demo } from "./shell";
import { Circuit } from "./signal";
import { Recent } from "./ui";
export function Scanner() {
  const { run, list } = useStore(),
    router = useRouter(),
    id = useSearchParams().get("retry");
  const [s, set] = useState(
      list.find((c) => c.check_id === id && !redacted(c.original_url))
        ?.original_url || "",
    ),
    [error, fail] = useState(""),
    [pending, wait] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  function change(v: string) {
    set(v);
    fail("");
    input.current?.focus();
  }
  async function submit() {
    if (!valid(s))
      return fail(
        "Nhập URL bắt đầu bằng http:// hoặc https:// và không chứa thông tin đăng nhập.",
      );
    wait(true);
    fail("");
    try {
      const { check_id } = await run({
        action: "check",
        body: { original_url: s.trim() },
      });
      if (!check_id) throw Error("Thiếu mã lượt kiểm tra.");
      router.push("/result/" + check_id);
    } catch (e) {
      wait(false);
      fail((e as Error).message);
    }
  }
  return (
    <div className="scanner">
      <form
        className="scan"
        aria-busy={pending}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="entry">
          <Link2 />
          <input
            ref={input}
            aria-label="URL cần kiểm tra"
            aria-invalid={!!error}
            aria-describedby="scan-feedback scan-note"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={s}
            onChange={(e) => change(e.target.value)}
            disabled={pending}
            placeholder="Dán đường dẫn cần kiểm tra…"
          />
          {s ? (
            <button
              type="button"
              aria-label="Xóa URL"
              disabled={pending}
              onClick={() => change("")}
            >
              <X />
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                try {
                  change(await navigator.clipboard.readText());
                } catch {
                  fail("Hãy dán trực tiếp vào ô URL.");
                }
              }}
            >
              <Clipboard />
              Dán
            </button>
          )}
        </div>
        <button disabled={pending} className="primary">
          {pending ? (
            <>
              <LoaderCircle className="animate-spin" />
              Đang phân tích
            </>
          ) : (
            <>
              <ScanLine />
              Kiểm tra URL
            </>
          )}
        </button>
      </form>
      <div id="scan-feedback" aria-live="polite">
        {error && <p role="alert">{error}</p>}
        {pending && mock && (
          <div className="sweep">Đang mô phỏng phân tích URL…</div>
        )}
      </div>
      {mock && (
        <div className="examples row">
          <span>Thử với</span>
          {examples.map((x, i) => (
            <button
              disabled={pending}
              type="button"
              key={x}
              onClick={() => change(x)}
            >
              <i className={"r" + (i + 1)} />
              {x.slice(8)}
            </button>
          ))}
        </div>
      )}
      <small id="scan-note" className="notice">
        <Info />
        Không nhập đường dẫn chứa mật khẩu, mã đăng nhập hoặc thông tin cá nhân.
      </small>
      <Demo />
    </div>
  );
}
export function ScannerPage() {
  const { me, list } = useStore();
  return (
    <main className="wrap narrow stack">
      <div className="center scanner-heading">
        <Circuit />
        <h1>Kiểm tra đường dẫn</h1>
        <p>Nhập URL đầy đủ, bao gồm http:// hoặc https://.</p>
        <Scanner />
      </div>
      {me && <Recent list={list.slice(0, 5)} />}
    </main>
  );
}
