# Hệ thống thiết kế PhishGuard

Nguồn chuẩn là [app/globals.css](../app/globals.css). Tailwind ánh xạ brand, canvas, panel, ink sang biến CSS. Chuyển theme bằng class trên html. Mặc định sáng.

| Token | Sáng | Tối | Cách dùng |
|---|---|---|---|
| --primary | #2563EB | #60A5FA | chữ nhấn và biểu đồ |
| --button | #2563EB | #2563EB | nền hành động có chữ trắng |
| --bg | #F8FAFC | #080D18 | nền trang |
| --surface | #FFFFFF | #101827 | thanh điều hướng, biểu mẫu |
| --muted | #F1F5F9 | #172235 | bề mặt phụ |
| --border | #E2E8F0 | #263449 | đường phân cách |
| --text | #0F172A | #F1F5F9 | tiêu đề |
| --secondary | #475569 | #CBD5E1 | nội dung |
| --r0 | #64748B | #94A3B8 | chưa xác định |
| --r1 | #15803D | #4ADE80 | an toàn, ShieldCheck |
| --r2 | #A16207 | #FBBF24 | nghi ngờ, TriangleAlert |
| --r3 | #B91C1C | #F87171 | nguy hiểm, ShieldX |

## Chữ và bố cục

Inter Variable có bộ ký tự Vietnamese. Hero 40–66 px, tiêu đề 26–32 px, mục 22–32 px, thẻ 17 px, thân bài 14–18 px, chú thích 12–13 px. URL dùng monospace. Line-height thân bài 1,55. Nhịp khoảng cách 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px. Nội dung công khai rộng tối đa 1.200 px, báo cáo 640 px. Header 72 px, mobile 64 px. Sidebar 246 hoặc 76 px. Nút bo 10 px, khối nội dung 16 px.

## Tương tác

Nút có phản hồi khi hover và nhấn. Trạng thái gồm icon kèm chữ, không phụ thuộc màu. Hộp thoại dùng dialog gốc, hỗ trợ Escape. Focus có viền. CSS giảm chuyển động theo thiết bị. Bảng chuyển sang danh sách với nhãn cột trên màn hình nhỏ. Các chi tiết kỹ thuật dùng details và summary. Biểu đồ có bảng số liệu hoặc chú giải kèm số lượng.

Xem [danh mục và hướng dẫn Figma](design/README.md).

## Cập nhật giao diện

[Chi tiết và ảnh](DESIGN-REVIEW.md). Hero dùng chữ 42–64 px trên desktop, 35–43 px trên điện thoại. Thanh đầu trang khu vực cá nhân và quản trị cao 64 px, còn 58 px trên điện thoại. Màu chữ cảnh báo sáng là #925706. Biểu đồ dùng các biến --chart0 đến --chart3 riêng theo theme. Logo nằm trong public/logo.svg và hình tín hiệu trong components/signal.tsx.
