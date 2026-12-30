# Phạm vi frontend và ma trận Use Case

Nguồn đối chiếu gồm 7 bảng trong CSDL.docx, các khóa nối trong ERD và hai tác nhân của sơ đồ Use Case. Khách là giả định của chế độ mô phỏng.

| Nhóm / vai trò | Màn hình | Nghiệp vụ và nguồn dữ liệu |
|---|---|---|
| Trang chủ · mọi người | / | Dán URL, thử ví dụ, xem minh họa, quy trình, mức rủi ro và FAQ |
| Xác thực | /register, /login | Đăng ký user, kiểm tra mật khẩu, đăng nhập theo role, chặn is_active=false trong users |
| 1 · khách và người dùng | /check-url | Kiểm tra cú pháp, tạo url_checks, hiển thị các lượt gần đây khi đăng nhập |
| 1 · theo quyền bản ghi | /result/[id] | Nối url_checks, url_features, prediction_results, model_versions. Che truy vấn, sao chép, xem SHAP và báo cáo |
| 2 · người dùng | /dashboard | Tổng theo kỳ, xu hướng theo ngày, phân bố rủi ro và lần kiểm tra mới nhất |
| 2 · người dùng | /history, /history/[id] | Lọc URL, ngày, trạng thái và rủi ro. Sắp xếp, phân trang, xem lại và điền URL để kiểm tra lại |
| 3 · người dùng | /report | Nhập URL, loại hình, mô tả và email. Tìm hoặc tạo check_id trước khi tạo phishing_reports |
| Bổ sung từ ERD · người dùng | /notifications | Lọc alerts theo is_read, xem lượt kiểm tra, đánh dấu đã đọc |
| 4 · admin | /admin | Thống kê người dùng, lượt kiểm tra, URL nguy hiểm, báo cáo chờ trong kỳ và mô hình hoạt động |
| 4 · admin | /admin/users | Lọc, xem hồ sơ, xác nhận khóa và mở khóa users |
| 4 · admin | /admin/urls | Gom normalized_url, đếm số lần, xem lần gần nhất và các lần liên quan |
| 4 · admin | /admin/history | Từng lượt url_checks toàn hệ thống, lọc cả khách và tài khoản |
| 3 · admin | /admin/reports | Tra cứu, xem lý do cùng phân tích, xác nhận duyệt hoặc từ chối và cập nhật reviewed_at |
| 4 · admin | /admin/settings | Xem phiên bản và các chỉ số model_versions. Ngưỡng hệ thống chỉ đọc |
| Lỗi | /403, đường dẫn không tồn tại, /500 | Từ chối truy cập, không tìm thấy, lỗi hệ thống và đường về trang chủ |

## Quy tắc liên kết

Một users có nhiều url_checks. Một lượt chỉ có tối đa một url_features vì check_id là FK duy nhất ở bảng này. Mỗi prediction_results tham chiếu một lượt và một model_versions. Một lượt có thể có nhiều dự đoán, cảnh báo và báo cáo. Các bảng url_checks, alerts, phishing_reports cho phép user_id rỗng. Báo cáo và cảnh báo bắt buộc nối tới lượt kiểm tra.

## Luồng nghiệm thu

1. Chọn một trong ba ví dụ → kiểm tra → đọc khuyến nghị → xem chi tiết kỹ thuật.
2. Đăng nhập user → kiểm tra → xem biểu đồ và lịch sử → lọc → mở chi tiết → quay về danh sách.
3. Báo cáo → chờ xử lý → admin xác nhận quyết định → danh sách và bộ đếm cập nhật. Kết quả dự đoán giữ nguyên.
4. Admin khóa user → đăng nhập bị từ chối → admin mở khóa → người dùng có thể đăng nhập.
