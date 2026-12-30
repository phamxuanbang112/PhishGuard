# Biên bản kiểm thử frontend

Thực hiện trên Windows với Node 24.20.0, npm 11.19.0 và Chrome headless qua playwright-core. Dữ liệu mô phỏng trong tab mới. Các lệnh lint, typecheck, test và build đều đạt. Bản production chạy tại 127.0.0.1:3210.

Xem [biên bản bàn giao mới nhất](FRONTEND-HANDOVER.md) để biết phạm vi kiểm tra theo từng nhóm, giới hạn và cách chạy script API riêng.

## Tái hiện

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start -- -H 127.0.0.1 -p 3210
```

Ở terminal thứ hai chạy `npm run test:browser` với Chrome đã cài. Có thể đổi TEST_URL sang máy chủ demo khác. Chỉ chạy trên môi trường mock. Script tạo lại ảnh trong docs/screenshots. Tiếp tục với npm run test:audit và npm run test:visual.

## Kết quả

| Mã | Nội dung | Quan sát |
|---|---|---|
| 01–03 | Ba URL mẫu | Đúng ba tiêu đề kết quả, ảnh safe, review và danger |
| 04 | Giao thức javascript | Có lỗi trong form. Unit test kiểm tra thêm data, file và URL chứa thông tin đăng nhập |
| 05 | Đăng ký rồi đăng nhập | Hiện lời chào tài khoản mới và lịch sử trống |
| 06–07 | Kiểm tra URL, lịch sử, lọc URL, mức rủi ro, trạng thái, từ ngày | Còn một bản ghi, mở được chi tiết |
| 08 | Gửi báo cáo mới, tìm ở admin, xác nhận phê duyệt | Báo cáo xuất hiện và số đang chờ giảm một |
| 09 | Khóa user mẫu | Đã khóa và form đăng nhập báo lỗi |
| 10 | User mở /admin | Hiện 403 |
| 11 | Sáng và tối | Có ảnh trang chủ và tổng quan quản trị ở cả hai chế độ |
| 12 | Tải lại trang kết quả và chi tiết lịch sử | Giữ đúng mức rủi ro |
| 13 | URL dài, query, lỗi, timeout, thiếu dữ liệu | Query bị che, lỗi có thông báo. Unit test kiểm tra null và trạng thái chưa hoàn tất |
| 14 | Tách dữ liệu | Tài khoản mới không có lịch sử, unit test đối chiếu user_id |
| 15 | Đồng bộ | Tổng lượt tăng một sau khi kiểm tra. KPI chờ duyệt giảm một sau quyết định |

Chín nhóm unit test bao gồm URL, trạng thái, quan hệ, 3 kịch bản, DTO/NULL, khóa, nhiều dự đoán, lưu phiên và API giả lập. Script Chrome còn kiểm tra tự điền báo cáo, thao tác đọc thông báo, mở trang quản lý URL, lịch sử và cấu hình. Không ghi nhận pageerror hoặc console.error trong lượt chạy cuối.

## Rà soát thị giác

Vòng đầu xem ảnh trang chủ desktop, mobile, đăng nhập, ba kết quả, dashboard và bảng. Sửa script để đợi route kết quả và kiểm tra badge hiển thị thay vì option ẩn. Vòng sau kiểm tra lại cỡ chữ ví dụ trên mobile, bố cục đăng nhập, khuyến nghị từng mức và giao diện tối. Xem [20 ảnh](screenshots).

Viewport chính 1440 × 900 và 390 × 844. Ảnh lưu toàn bộ chiều dài trang. Script đo tràn ngang tài liệu tại 360, 390, 430, 768, 1024, 1280, 1440 và 1920 px trên trang chủ, ba kết quả, URL dài, dashboard, lịch sử, quản trị, người dùng và báo cáo. Kiểm tra tối trên trang chủ, tổng quan quản trị, lịch sử hệ thống, URL và cấu hình. Không phát hiện tràn ngang cấp trang. Bảng rộng có vùng cuộn riêng.

## Giới hạn

Chưa chạy với Backend thật, thiết bị vật lý, Safari, Firefox hoặc trình đọc màn hình. Chưa chứng nhận WCAG. Đã bổ sung thử từ chối báo cáo, mở khóa và giả lập giao diện theo hệ điều hành trong tests/handover.mjs. Dữ liệu đo lường trong ảnh không phải chỉ số thực tế.

## Kiểm tra sau khi tinh chỉnh giao diện

Xem [báo cáo rà soát](DESIGN-REVIEW.md). Lượt cuối đạt lint, kiểm tra kiểu, production build, chín nhóm unit test, bài kiểm tra nghiệp vụ trên Chrome, kiểm tra bàn phím và 105 trường hợp hiển thị.
