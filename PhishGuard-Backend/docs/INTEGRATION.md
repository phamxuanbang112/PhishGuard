# Tích hợp B và C

## Mỗi thao tác đi đâu?

B dùng services/index.ts → fetch với credentials include, JSON trực tiếp, cache no-store, 15 giây. components/store.tsx thay toàn bộ data sau mỗi lệnh. Gọi S là HTTP 200 với {"data":{...}} gồm current và bảy mảng. Mỗi hàng đều đủ khóa, kể cả giá trị null. ID là chuỗi số, current là user_id của phiên hoặc null. Ngày có múi giờ, tỷ lệ từ 0 đến 1. Schema chi tiết ở openapi.json, đối chiếu lib/types.ts, fields.ts, adapter.ts.

| Màn hình | Thao tác | Yêu cầu | Trả về | Bảng chính | Quyền |
|---|---|---|---|---|---|
| Mở web hoặc F5 | Khôi phục | GET /session | S | sessions, 7 bảng theo quyền | Mọi phiên |
| /register | Tạo tài khoản | POST /register full_name, email, password | S khách | users | Khách |
| /login | Đăng nhập | POST /login email, password | S có current | users, sessions | Tài khoản active |
| Thanh điều hướng | Thoát | POST /logout không body | S khách mới | sessions | Mọi phiên |
| /check-url, trang chủ | Quét | POST /check original_url | S và check_id ngang cấp data | url_checks, url_features, model_versions, prediction_results, alerts | Khách hoặc tài khoản active |
| /report | Phản ánh | POST /report check_id, reason | S thêm pending | phishing_reports, url_checks | User sở hữu lượt |
| /notifications | Đọc | POST /read alert_id | S có is_read true | alerts | User sở hữu, đọc lại được |
| /admin/reports | Duyệt | POST /review report_id, status | S có reviewed_at | phishing_reports | Admin, chỉ pending |
| /admin/users | Khóa/mở | POST /account user_id, is_active | S cập nhật | users, sessions | Admin khác người đích |
| Lịch sử, chi tiết, dashboard, quản trị | Tìm kiếm, lọc, thống kê, phân trang | Dùng S đã tải | B tính trong trình duyệt | Không truy vấn thêm khi lọc | Phạm vi phiên |
| Cài đặt | Xem | Dùng S | Chỉ đọc | model_versions và kết quả liên quan | Theo giao diện |

Ví dụ POST /report với `{"check_id":"42","reason":"Kiểm tra lại tên miền"}`. Form mới của B gọi /check trước nếu cần. Không lưu email liên hệ, category hoặc confirm_password. /reset thuộc mock. Trang đang mở không tự cập nhật khi admin thay đổi dữ liệu ở trình duyệt khác. F5 để lấy phiên mới. Với nhiều dự đoán, lib/map.ts chọn predicted_at mới nhất.

## Quyết định so với tuần 1

- Nhóm 8 và bảng giao việc xác định C phụ trách API và PostgreSQL. Trong đầu vào hiện tại có cấu trúc thư mục và SQL, chưa có mã Python của C để ghép trực tiếp. Bản này gom models.py, schemas.py, repositories.py và database.py thay vì mỗi bảng một file. SQLAlchemy 2 Core ánh xạ bảng, Session quản lý transaction. Hai revision dùng đúng khóa ngoại, IDENTITY, index, trigger updated_at và quy tắc xóa của SQL gốc.
- Ưu tiên chín route gốc của Frontend thay cho /auth/*, /checks và /admin/* trong kế hoạch. B nhận snapshot cả sau lệnh ghi. Không dùng Bearer. Chọn Argon2id thay bcrypt theo prompt mới. Không tự đăng nhập khi đăng ký và không cho client gán role.
- SQL giữ benign ↔ JSON legitimate, confirmed ↔ approved, medium ↔ warning. low cũ đọc thành info, high thành warning, critical giữ nguyên. Trạng thái reviewing cũ hiển thị như pending vì B chỉ có ba trạng thái. Bản ghi reviewing cũ không được duyệt qua API chỉ nhận pending, cần đối soát riêng trước khi nhập dữ liệu cũ. Luồng mới không tạo reviewing.
- Thêm sessions và url_checks.guest_hash. current được tính từ phiên, không có cột current. Khóa duy nhất có điều kiện trên user_id, check_id chặn hai báo cáo pending trùng. SELECT FOR UPDATE khóa hàng khi duyệt, người thứ hai nhận 409. Duyệt không ghi đè dự đoán. Bản vá phía B chỉ thêm nhãn điểm rules, không đổi API hoặc mock. Đảo bản vá bằng `git apply -R ..\PhishGuard-Frontend.patch` từ Frontend nếu hai file còn đúng phiên bản đã vá.

## Phiên, quyền và giới hạn

Cookie pg_session HttpOnly, SameSite=Lax. Trình duyệt chỉ giữ mã ngẫu nhiên. PostgreSQL giữ SHA-256 của mã này, tách biệt mật khẩu Argon2id. Đổi mã khi login/logout, mã trước bị xóa. Khóa tài khoản thu hồi mọi phiên, mở lại phải đăng nhập mới. Phiên hết hạn sau SESSION_HOURS giờ kể từ lúc cấp, mặc định 24, không tự gia hạn. GET /session khi hết hạn cấp khách mới. Khách khác trình duyệt được phân biệt bằng guest_hash. Nhiều tab cùng hồ sơ trình duyệt thường chia sẻ cookie. Logout làm lượt khách mất liên kết, không tự gán sang tài khoản. Form báo cáo sau đăng nhập có thể kiểm tra lại URL trong phiên user.

Snapshot lọc ngay bằng SQL. User xem chính mình, lượt của mình, báo cáo và cảnh báo đúng chủ, các dự đoán, đặc trưng, mô hình liên quan. Admin xem dữ liệu công khai của cả hệ thống gồm lượt khách. Không trả password_hash, model_path, token hoặc guest_hash. JSON đặc trưng được dựng lại từ các trường cho phép. Đặt Cache-Control no-store. Chỉ chạy cục bộ với dữ liệu thử vì URL gốc, query và nội dung báo cáo có lưu trong PostgreSQL. Không đưa đường dẫn chứa mã đăng nhập vào demo. Không bật SQL echo, không log nội dung request, tắt access log khi chạy. Dữ liệu nghiệp vụ giữ tới khi nhóm dọn DB thử theo kế hoạch của nhóm, không tự xóa. Chạy hằng ngày tại Backend `python -m app.cli cleanup` hoặc `docker compose exec api python -m app.cli cleanup` để dọn phiên hết hạn và chuyển lượt treo hơn 10 phút thành failed.

POST bắt buộc Origin trùng danh sách ORIGINS và Content-Type application/json kể cả logout. CORS credentials cho GET, POST, OPTIONS. HTTPS dùng Secure, cài COOKIE_SECURE=true và đặt hai phía cùng site khi triển khai. Giới hạn theo IP mỗi 60 giây trong một tiến trình gồm login 12, register 10, check 40, report 10. Khởi động lại sẽ xóa bộ đếm. Muốn nhiều worker cần cơ chế đếm chung. Snapshot toàn bộ và lịch sử dài cần phân trang phía server nếu triển khai ở quy mô lớn.

| Mã | Ý nghĩa |
|---|---|
| 401 | Chưa xác thực hoặc đăng nhập sai |
| 403 | Sai Origin, sai quyền, tài khoản khóa hoặc tự khóa |
| 404 | Không tìm thấy hoặc không thuộc người dùng |
| 409 | Email trùng, báo cáo trùng, đã duyệt hoặc đăng ký khi đang đăng nhập |
| 422 | Sai trường, ID, Content-Type hay URL |
| 429 | Đạt giới hạn |
| 500 / 503 | Lỗi xử lý / DB chưa sẵn sàng |

Lỗi API dùng `{"detail":"..."}`. Preflight OPTIONS bị CORS từ chối có thể trả 400 do middleware. Frontend hiện thông báo riêng cho 401, 403, 404 và thông báo chung cho các lỗi HTTP còn lại. AI lỗi vẫn nhận 200 kèm lượt failed để mở trang kết quả.
