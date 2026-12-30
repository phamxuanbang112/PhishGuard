# PhishGuard · Bàn giao cho thành viên Backend

Thư mục này chứa toàn bộ frontend đã kiểm thử, kèm mã nguồn, tài liệu, sơ đồ và mẫu API. Mở terminal **ngay tại thư mục chứa tệp này và package.json**. Frontend mặc định chạy bằng dữ liệu mô phỏng. Nhóm chưa xác nhận API thật.

## Bắt đầu trong ba bước

1. Cài [Node.js 24](https://nodejs.org/) kèm npm. Kiểm tra bằng `node -v` và `npm -v`.
2. Chạy lần lượt hai lệnh dưới đây. Lần cài đầu cần mạng nếu chưa có cache.

```sh
npm ci
npm run dev
```

3. Mở [http://localhost:3000](http://localhost:3000) rồi chọn Đăng nhập. Dùng một tab để chuyển giữa hai tài khoản mẫu.

| Vai trò | Email | Mật khẩu thử | Trang sau đăng nhập |
|---|---|---|---|
| User | user@example.test | Demo1234 | /dashboard |
| Admin | admin@example.test | Demo1234 | /admin |

Nếu PowerShell chặn npm.ps1, dùng `npm.cmd ci` và `npm.cmd run dev`. Không cần cài PostgreSQL hay chạy mô hình để xem demo.

## Nên thử trước khi viết API

Đăng nhập user → kiểm tra `https://review.example.test` → xem kết quả → gửi báo cáo → đăng xuất → đăng nhập admin → Quản lý báo cáo → phê duyệt hoặc từ chối. Hai URL còn lại là `https://safe.example.test` và `https://danger.example.test`. Chỉ nhập dữ liệu giả. Mật khẩu và kết quả demo không có giá trị với hệ thống thật.

## Bắt đầu tích hợp từ đâu?

**Làm GET /session trước.** Frontend gọi endpoint này ngay cả khi khách mở trang chủ. Khi chưa đăng nhập, trả HTTP 200 cùng [dữ liệu khách](backend/examples/session.json). Sau đó nối đăng nhập và kiểm tra URL theo [hướng dẫn tích hợp](backend/HUONG-DAN-TICH-HOP.md).

| Cần tìm | Mở tệp |
|---|---|
| Các bước kết nối, xử lý lỗi và nghiệm thu | [backend/HUONG-DAN-TICH-HOP.md](backend/HUONG-DAN-TICH-HOP.md) |
| Đặc tả có thể nhập vào công cụ hỗ trợ OpenAPI 3.1 | [backend/openapi.proposed.json](backend/openapi.proposed.json) |
| Ví dụ request và response của 9 endpoint | [backend/examples](backend/examples) |
| Kiểm tra phản hồi JSON bằng adapter đang dùng | [backend/verify.mjs](backend/verify.mjs) |
| ERD và Use Case | [ERD](backend/reference/ERD.jpg) · [Use Case](backend/reference/Use-Case.jpg) |
| Mapping 76 cột của 7 bảng từ CSDL.docx, quyền, route, kiểm thử | [docs/FRONTEND-HANDOVER.md](docs/FRONTEND-HANDOVER.md) |
| Mã nguồn quyết định kiểu dữ liệu và cách gọi API | [lib/types.ts](lib/types.ts) · [lib/fields.ts](lib/fields.ts) · [lib/adapter.ts](lib/adapter.ts) · [services/index.ts](services/index.ts) |
| Hướng dẫn frontend và ảnh chụp | [README.md](README.md) · [docs/screenshots](docs/screenshots) |

Ví dụ JSON và OpenAPI mô tả giao diện mà frontend đang chờ. Nếu nhóm đã có định dạng khác, gửi lại đặc tả hoặc response mẫu đã ẩn dữ liệu riêng để phía frontend điều chỉnh adapter. Không thay đổi CSDL chỉ để khớp ví dụ.
