# PhishGuard – AI URL Detection

Kiểm tra trước khi nhấp. Frontend tiếng Việt cho ba nhóm khách, người dùng và quản trị viên. Giao diện mặc định dùng kịch bản minh họa trong trình duyệt. Không có mô hình AI, cơ sở dữ liệu hay máy chủ nghiệp vụ trong gói này.

![Trang chủ](docs/screenshots/home.png)

**[Bàn giao frontend, mapping 7 bảng và kết quả audit](docs/FRONTEND-HANDOVER.md)**

## Chạy trên máy

1. Cài Node.js 24 kèm npm từ [Node.js](https://nodejs.org/). Trên Windows dùng bản MSI phù hợp với bộ xử lý, rồi mở terminal mới. Kiểm tra bằng `node -v` và `npm -v`.
2. Mở terminal tại thư mục chứa package.json và chạy

```sh
npm ci
npm run dev
```

Lệnh npm ci dùng phiên bản đã khóa trong package-lock.json. Có thể dùng npm install khi phát triển. Mở [localhost:3000](http://localhost:3000). Không cần tệp .env cho bản mô phỏng. Với bản production, dừng dev rồi chạy `npm run build` và `npm start`. Cả hai dùng Webpack.

## Trình diễn

Vào Đăng nhập và chọn **Người dùng** hoặc **Quản trị viên**. Có thể nhập thủ công theo bảng sau.

| Vai trò | Email | Mật khẩu mẫu |
|---|---|---|
| Người dùng | user@example.test | Demo1234 |
| Quản trị viên | admin@example.test | Demo1234 |

Dùng một tab để chuyển vai trò. Sau khi gửi báo cáo, đăng xuất rồi dùng tài khoản quản trị để duyệt. Dùng menu avatar → Đặt lại dữ liệu để khôi phục mẫu. Đóng tab để bỏ phiên. Dữ liệu demo lưu trong sessionStorage, mật khẩu đăng ký thử chỉ giữ trong bộ nhớ JavaScript. Sau khi tải lại, phiên hiện có vẫn hoạt động nhưng đăng nhập lại bằng mật khẩu tự tạo cần đăng ký lại sau khi đặt lại mẫu. Tên và email tự đăng ký được thay bằng bí danh sau refresh. URL tùy chỉnh có thể bị ẩn, chỉ còn mã lượt để báo cáo. Mô tả vẫn được lưu sau khi che một số mẫu thường gặp. Chỉ nhập thông tin hư cấu.

| URL nhập vào ô kiểm tra | Phản hồi mô phỏng |
|---|---|
| https://safe.example.test | An toàn · 2,4% |
| https://review.example.test | Nghi ngờ · 46,5% |
| https://danger.example.test | Nguy hiểm · 93,25% |
| https://error.example.test | Lỗi dịch vụ |
| https://timeout.example.test | Hết thời gian chờ |

Các URL khác trả về kịch bản nghi ngờ cố định. Kết quả không xác định độ an toàn thực tế. Trình duyệt không truy cập URL đích.

## Kiến trúc

- `app/` chứa route Next.js App Router, metadata, trang lỗi và Tailwind CSS 4.
- `components/` chứa giao diện React, biểu đồ Recharts, điều hướng, hook useStore và Provider. Inter được nạp cục bộ. Lucide, Sonner và next-themes đảm nhiệm biểu tượng, phản hồi và giao diện.
- `lib/` chứa DTO TypeScript strict, bộ chuyển đổi và định dạng.
- `services/` tách bộ dữ liệu mô phỏng khỏi bộ gọi HTTP. Xem [hợp đồng đề xuất](docs/API-CONTRACT.md).
- `tests/` có kiểm thử Node và Chrome. Xem [kết quả và cách chạy](docs/TESTING.md).
- `docs/` có [ma trận chức năng](docs/REQUIREMENTS.md), [giả định](docs/ASSUMPTIONS.md), [khảo sát](docs/UI-RESEARCH.md), [hệ thống thiết kế](docs/DESIGN-SYSTEM.md), [wireframe](docs/design/README.md) và [ảnh](docs/screenshots).

## Chuyển sang API

Sao chép .env.example thành .env.local. Đặt NEXT_PUBLIC_USE_MOCK=false và NEXT_PUBLIC_API_BASE_URL bằng URL gốc API của nhóm, bỏ dấu gạch chéo cuối. Khởi động lại dev hoặc build lại production. Chỉ dùng địa chỉ công khai, không đặt khóa bí mật trong biến NEXT_PUBLIC. Điểm cuối và hình dạng phản hồi đang là đề xuất. Điều chỉnh services/index.ts khi có OpenAPI. Lỗi API được báo trực tiếp.

## Kiểm thử
Chạy npm run lint, npx tsc --noEmit, npm run format:check, npm test và npm run build. Sau đó chạy npm start -- -H 127.0.0.1 -p 3210. Mở terminal thứ hai, chạy npm run test:browser, npm run test:audit và npm run test:visual. Cần cài Google Chrome cho ba lệnh cuối. Các bài thử này dùng chế độ mock. Bài thử API riêng được mô tả ở mục 7 của tài liệu bàn giao.

## Khắc phục sự cố

- Nếu PowerShell chặn npm.ps1, dùng npm.cmd với cùng tham số.
- Nếu cổng 3000 đang bận, dùng `npm run dev -- -p 3001`.
- Nếu cài đặt dở dang, chạy `npm ci` với kết nối npm khả dụng. Dừng server trước khi build lại.
- Nếu trình duyệt chặn clipboard, dán vào ô bằng Ctrl+V. Cho phép dữ liệu phiên để chạy demo.
- Nếu thấy lỗi cấu hình, kiểm tra URL gốc, CORS, cookie và GET /session. Muốn quay về mẫu, chủ động đổi chế độ rồi khởi động lại.

Xem [vòng tinh chỉnh giao diện và kiểm thử responsive](docs/DESIGN-REVIEW.md).
