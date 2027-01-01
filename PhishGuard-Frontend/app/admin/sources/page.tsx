"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/components/store";
import { mock } from "@/lib/map";

type Row = {
  source: string; state: string; count: number; updated: number | null;
  expires: number | null; attempt: number | null; outcome: string | null;
  code: number | null; next_run: number | null;
};
type Summary = {worker: number | null; sources: Row[]; online?:Record<string,{enabled:boolean;today:number;daily_limit:number}>};
const names: Record<string,string> = {team:"Nội bộ", phishtank:"PhishTank", openphish:"OpenPhish"};
const labels: Record<string,string> = {
  ready:"Sẵn sàng", partial:"Dùng được một phần", missing:"Chưa có tệp",
  expired:"Đã hết hạn", invalid:"Sai định dạng", empty:"Tệp rỗng",
  network:"Lỗi kết nối", http:"Lỗi HTTP", io:"Lỗi đọc hoặc ghi tệp",
  config:"Kiểm tra cấu hình", rejected:"Từ chối do chất lượng dữ liệu",
};
const date = (v:number|null) => v ? new Date(v*1000).toLocaleString("vi-VN") : "—";

export default function Sources() {
  const {admin} = useStore();
  const [view,setView] = useState<Summary|null>(null);
  const [error,setError] = useState(false);
  const [revision,reload] = useState(0);
  useEffect(()=>{
    if(!admin || mock) return;
    const controller = new AbortController();
    async function update(){
      try {
        const r = await fetch(process.env.NEXT_PUBLIC_API_BASE_URL+"/admin/sources",{
          cache:"no-store",credentials:"include",signal:controller.signal
        });
        if(!r.ok) throw Error();
        const data:Summary = await r.json();
        if(!controller.signal.aborted){ setView(data); setError(false); }
      } catch {
        if(!controller.signal.aborted) setError(true);
      }
    }
    void update();
    const timer = setInterval(update,60000);
    return ()=>{ controller.abort(); clearInterval(timer); };
  },[admin,revision]);
  if (!admin) return null;
  return <main className="wrap stack">
    <div className="between flex-wrap">
      <h1>Nguồn cảnh báo</h1>
      <button className="secondary-button" onClick={()=>reload(v=>v+1)}>Làm mới trạng thái</button>
    </div>
    {mock ? <p>Trang này cần kết nối với API thật.</p> : error ?
      <p role="alert">Chưa đọc được trạng thái mới. Kiểm tra kết nối và phiên quản trị.</p> :
      !view ? <p>Đang đọc dữ liệu…</p> : <>
      <p>Tiến trình cập nhật ghi nhận hoạt động lần cuối lúc {date(view.worker)}. Trang tự làm mới mỗi phút.</p>
      <div className="grid gap-4 xl:grid-cols-3">
        {view.sources.map(s=>{
          const usable = ["ready","partial"].includes(s.state);
          const failed = s.outcome && !["ready","partial"].includes(s.outcome);
          return <section key={s.source} className="box stack">
            <h2>{names[s.source]}</h2>
            <strong className={usable ? "tag r1" : "tag r2"}>{labels[s.state] || s.state}</strong>
            <h3>{(usable ? s.count : 0).toLocaleString("vi-VN")} URL đang dùng</h3>
            <div><small>Dữ liệu cập nhật lúc</small><p>{date(s.updated)}</p></div>
            <div><small>Hết hạn lúc</small><p>{date(s.expires)}</p></div>
            {s.source === "team" ? <p>Đọc trực tiếp từ verified.txt.</p> : <>
              <div><small>Lần thử gần nhất · {date(s.attempt)}</small>
              <p>{s.outcome ? labels[s.outcome] : "Chưa cập nhật"} {s.code ?? ""}</p></div>
              {failed && usable && <strong>Đang dùng bản hợp lệ trước đó.</strong>}
              <div><small>Lịch tải tiếp theo</small><p>{s.next_run ? date(s.next_run) : "Chưa có lịch"}</p></div>
            </>}
          </section>;
        })}
      </div>
      <section className="box stack">
        <h2>Tra cứu trực tuyến theo yêu cầu</h2>
        {Object.entries(view.online??{}).map(([key,s])=><p key={key}>
          <strong>{key==="google"?"Google Safe Browsing":"VirusTotal"}</strong> · {s.enabled?"Đã đặt khóa":"Chưa đặt khóa"} · {s.today}/{s.daily_limit} lượt
        </p>)}
        <small>Bộ đếm của tiến trình trong 24 giờ qua, đặt lại khi khởi động API. Có khóa chưa xác nhận quyền truy cập.</small>
      </section>
      <p>Số lượng được tính riêng từng nguồn sau khi loại URL trùng. Dữ liệu hết hạn sẽ ngừng tham gia đối chiếu.</p>
    </>}
  </main>;
}
