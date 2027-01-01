"use client";
import {useState} from "react";
import type {Reports} from "@/lib/online";

const states:Record<string,string> = {
  hit:"Có cảnh báo về rủi ro", review:"Có dấu hiệu cần kiểm tra",
  miss:"Chưa thấy cảnh báo trong kết quả này", unknown:"Chưa có báo cáo đủ dữ liệu",
  stale:"Dữ liệu quá cũ hoặc đã hết hạn", off:"Chưa cấu hình khóa API",
  private:"Đã giữ trên máy vì URL không đủ điều kiện chia sẻ",
  busy:"Nguồn đang bận", quota:"Đã chạm giới hạn truy vấn",
  auth:"Kiểm tra khóa và quyền API", timeout:"Hết thời gian chờ",
  error:"Nguồn không phản hồi hợp lệ"
};
export function Online({id,url,reports,change}:{id:string;url:string;reports:Reports;change:(v:Reports)=>void}) {
  const [google,setGoogle]=useState(true);
  const [vt,setVt]=useState(true);
  const [ok,consent]=useState(false);
  const [busy,loading]=useState(false);
  const [error,fail]=useState("");
  async function run(){
    if(busy || !ok || !(google||vt)) return;
    fail(""); loading(true);
    try{
      const response=await fetch(process.env.NEXT_PUBLIC_API_BASE_URL+"/check/online",{
        method:"POST",credentials:"include",cache:"no-store",signal:AbortSignal.timeout(11000),
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({check_id:id,google,vt,consent:ok})
      });
      if(!response.ok) {
        fail(response.status===429 ? "Thao tác quá nhanh. Hãy thử lại sau một phút." :
          "Không thể tra cứu. Kiểm tra phiên đăng nhập và quyền xem kết quả.");
        return;
      }
      change(await response.json());
    } catch {fail("Không nhận được phản hồi mới. Hãy kiểm tra kết nối.");}
    finally {loading(false); consent(false);}
  }
  return <section className="box stack remote-check">
    <h3>Đối chiếu trực tuyến</h3>
    <p>Chỉ gửi URL công khai. Nguồn được chọn sẽ nhận địa chỉ dưới đây, kể cả đường dẫn.
      VirusTotal chỉ được hỏi báo cáo đã có. Không gửi liên kết đăng nhập, tài liệu riêng hoặc mã cá nhân.</p>
    <code style={{overflowWrap:"anywhere"}}>{url}</code>
    <div className="row flex-wrap">
      <label><input type="checkbox" disabled={busy} checked={google}
        onChange={e=>{setGoogle(e.target.checked);consent(false);}}/> Google Safe Browsing</label>
      <label><input type="checkbox" disabled={busy} checked={vt}
        onChange={e=>{setVt(e.target.checked);consent(false);}}/> VirusTotal</label>
    </div>
    <p>Google Safe Browsing và các nguồn khác có thể báo nhầm hoặc bỏ sót.
      Kết quả trực tuyến chỉ dùng tạm trên trang này, không thay đổi lịch sử.</p>
    <label><input type="checkbox" disabled={busy} checked={ok} onChange={e=>consent(e.target.checked)}/>
      Tôi xác nhận URL này công khai và đồng ý gửi đến các nguồn đã chọn.</label>
    <button type="button" className="secondary-button" disabled={busy||!ok||!(google||vt)}
      onClick={run}>{busy?"Đang tra cứu…":"Tra cứu thêm"}</button>
    {error && <p role="alert">{error}</p>}
    <div className="stack" aria-live="polite">
      {(["google","vt"] as const).map(k=>{
        const r=reports[k];
        if(!r) return null;
        return <div key={k}>
          <strong>{k==="google"?"Google Safe Browsing":"VirusTotal"} · {states[r.state]??"Chưa xác định"}</strong>
          {r.cached && <small> · Từ bộ nhớ đệm</small>}
          {k==="vt" && r.total!=null && <p>Trong {r.total} kết quả, {r.malicious} báo độc hại, {r.suspicious} báo nghi ngờ.
            {r.analyzed ? " Phân tích lúc "+new Date(r.analyzed*1000).toLocaleString("vi-VN") : ""}</p>}
        </div>;
      })}
    </div>
  </section>;
}
