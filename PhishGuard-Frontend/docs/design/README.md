# Dựng lại trong Figma

Bàn giao 11 wireframe SVG tỷ lệ 1440 × 960, không có file .fig native. Đây là bố cục giản lược. Số trong wireframe chỉ để định vị. Ảnh giao diện chạy thực tế nằm trong [screenshots](../screenshots). Bảng màu, token, chữ và khoảng cách ở [Design System](../DESIGN-SYSTEM.md).

## Cách nhập

1. Cài Inter có tiếng Việt, tạo trang Foundations, Components và Screens. Tạo hai mode Light và Dark cho bộ biến theo bảng token.
2. Kéo SVG vào Screens. Kiểm tra các nhóm header, nav, form, scanner, risk, charts và records tùy màn hình. SVG chứa text gốc. Nếu trình nhập chuyển chữ thành vector, tạo text layer theo nội dung trong thẻ text và đặt Inter.
3. Tạo Auto Layout ngang cho header và hàng thao tác, dọc cho form. Dùng Fill container cho input, Hug contents cho nút và badge. Tách logo từ public/logo.svg rồi ghép chữ PhishGuard.
4. Dựng các biến thể mặc định, hover, focus, disabled, loading và lỗi. Sao chép frame sang 390 × 844. Thu menu thành drawer, tách nút kiểm tra xuống hàng mới, xếp biểu đồ dọc và thay bảng bằng danh sách.
5. Gắn prototype theo các luồng dưới đây. Kiểm tra lại bản tối, dấu tiếng Việt và URL dài bằng ảnh mẫu.

## Danh mục thành phần

| Tệp TSX | Thành phần |
|---|---|
| shell | Logo, Demo, ThemeToggle, Popup, Account, Frame, Modal, ErrorState |
| scanner, home | Scanner, Circuit, ví dụ, hướng dẫn, FAQ |
| forms | Auth, Password, ReportPage |
| risk, result | RiskIcon, RiskBadge, RiskMeter, RiskSummary và nhóm đặc trưng |
| ui, store | PageHeader, EmptyState, LoadingSkeleton, CopyButton, UrlDisplay, Recent và badge trạng thái |
| dashboard, charts | KPI, kỳ thời gian, đồ thị vùng, donut, chú giải |
| records | Ô tìm, bộ lọc, phân trang, bảng, drawer và xác nhận |

## Sitemap và luồng

- Công khai · 1-home → 4-scanner → 5-result. 2-login ↔ 3-register.
- Cá nhân · 2-login → 6-dashboard → 7-history → 5-result → 8-report. Chuông đi đến thông báo và chi tiết lịch sử.
- Quản trị · 2-login → 9-admin → 10-users → xác nhận khóa hoặc mở khóa.
- Kiểm duyệt · 8-report → chờ xử lý → 11-reports → drawer → xác nhận → 9-admin. Các nhánh khác gồm quản lý URL, lịch sử toàn hệ thống và cấu hình.
- Sơ đồ route đầy đủ trong [ma trận màn hình](../REQUIREMENTS.md).
