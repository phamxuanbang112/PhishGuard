import { Scanner } from "./scanner";
import { Logo, ReportLink } from "./shell";
import { RiskBadge, RiskMeter, descriptions, tips } from "./risk";
import {
  Globe2,
  Link2,
  ScanLine,
  ChartNoAxesColumn,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { Circuit } from "./signal";
const faq = [
  [
    "Phishing là gì?",
    "Đây là hình thức giả mạo một tổ chức hoặc cá nhân đáng tin để dụ bạn cung cấp thông tin nhạy cảm.",
  ],
  [
    "PhishGuard kiểm tra URL như thế nào?",
    "Hệ thống được thiết kế để phân tích đặc trưng của URL bằng mô hình AI. Chế độ mô phỏng chỉ dùng dữ liệu mẫu và không truy cập trang đích.",
  ],
  [
    "Kết quả kiểm tra có chính xác tuyệt đối không?",
    "Không. Luôn xác minh tên miền và nguồn gửi trước khi chia sẻ thông tin.",
  ],
  [
    "Tôi nên làm gì khi URL bị cảnh báo?",
    "Dừng truy cập và liên hệ tổ chức qua kênh chính thức mà bạn biết.",
  ],
  [
    "Tôi có thể báo cáo đường dẫn đáng ngờ không?",
    "Đăng nhập và chọn Báo cáo lừa đảo để gửi thông tin cho quản trị viên.",
  ],
];
export function Home() {
  return (
    <main>
      <section className="hero center">
        <div className="relative wrap">
          <Circuit />
          <h1>
            Kiểm tra trước <em>khi nhấp.</em>
          </h1>
          <p>
            Phân tích URL bằng AI để nhận diện dấu hiệu lừa đảo và đánh giá rủi
            ro trước khi truy cập.
          </p>
          <Scanner />
        </div>
      </section>
      <section className="wrap walkthrough">
        <div>
          <div className="kicker">Cách hoạt động</div>
          <h2>Từ đường dẫn đến kết quả</h2>
          {[Link2, ScanLine, ChartNoAxesColumn].map((Icon, i) => (
            <div key={i} className="step">
              <b>
                <Icon />
              </b>
              <div>
                <h3>
                  {
                    [
                      "Nhập đường dẫn",
                      "Phân tích đặc trưng URL",
                      "Nhận kết quả và khuyến nghị",
                    ][i]
                  }
                </h3>
                <p>
                  {
                    [
                      "Dán URL bạn muốn kiểm tra vào ô phía trên.",
                      "Xem xét tên miền, cấu trúc và ký tự bất thường.",
                      "Đọc mức rủi ro và hướng dẫn trước khi quyết định.",
                    ][i]
                  }
                </p>
              </div>
            </div>
          ))}
        </div>
        <article className="sample box stack">
          <div className="between">
            <h3>Kết quả phân tích</h3>
            <small className="tag">Ví dụ minh họa</small>
          </div>
          <div className="between">
            <div className="row">
              <Globe2 />
              <code>review.example.test</code>
            </div>
            <RiskBadge n={2} />
          </div>
          <RiskMeter n={2} value={0.465} />
          <p>
            Đường dẫn có một số dấu hiệu bất thường. Hãy xác minh nguồn gửi
            trước khi truy cập.
          </p>
          <Link className="row ink" href="/check-url">
            Kiểm tra đường dẫn của bạn <ArrowRight />
          </Link>
        </article>
      </section>
      <section className="wrap guide pb-20">
        <h2>Hiểu các mức độ rủi ro</h2>
        <div className="grid md:grid-cols-3 gap-6 mt-8">
          {[1, 2, 3].map((n) => (
            <article className="box stack" key={n}>
              <RiskBadge n={n} />
              <p>{descriptions[n]}</p>
              <strong>{tips[n]}</strong>
            </article>
          ))}
        </div>
      </section>
      <section className="wrap narrow questions pb-20">
        <h2>Câu hỏi thường gặp</h2>
        {faq.map(([q, a]) => (
          <details key={q} className="faq">
            <summary className="between">
              {q}
              <ChevronDown />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <footer>
        <div className="wrap between">
          <Logo />
          <ReportLink />
        </div>
      </footer>
    </main>
  );
}
