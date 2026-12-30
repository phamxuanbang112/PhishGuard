# Giả định cần xác nhận

- Không có repository hay API contract ban đầu. Tên trường, kiểu và NULL theo CSDL.docx. Không có thay đổi lược đồ. bigint đi qua mạng dưới dạng chuỗi, numeric chấp nhận chuỗi thập phân hoặc số. Ngày ISO hiển thị theo vi-VN và múi giờ thiết bị.
- Sơ đồ Use Case vẽ User và Admin. Trong demo, khách được kiểm tra vì url_checks.user_id nullable. Mỗi tab là một phiên mẫu. Khách chỉ được xem lượt khách tự tạo trong tab đó. Quản trị viên không được gửi báo cáo từ form user. Người dùng đăng nhập chỉ xem lượt mang mã của mình. Khi chuyển từ lượt khách sang gửi báo cáo sau đăng nhập, tạo lượt thuộc tài khoản. Backend cần quyết định quyền nhận lại lượt khách.
- Đăng ký mặc định user, tối thiểu 8 ký tự là quy tắc UX tạm. Admin được gán trước. Không có tự cấp quyền, xóa người dùng hay tự khóa tài khoản admin đang dùng.
- Các giá trị dự kiến là user/admin, pending/processing/completed/failed, safe/suspicious/dangerous. Mapper nhận cả chữ hoa và thường. is_active biểu diễn trạng thái tài khoản. severity độc lập với risk_level. Trạng thái mới hoặc thiếu dự đoán không được gán an toàn.
- Dùng dự đoán mới nhất theo predicted_at. Số lượt tính theo check_id, không theo số dự đoán. URL trong trang quản lý gom theo normalized_url, không gom theo domain. Bộ lọc thời gian áp dụng cho lượt và báo cáo, tổng tài khoản là toàn hệ thống.
- Use Case yêu cầu loại hình và email liên hệ nhưng phishing_reports không có hai cột này. Chỉ kiểm tra tại form. reason chứa đúng mô tả. Chờ nhóm xác nhận nơi nhận hai giá trị. Giá trị pending của CSDL được ánh xạ như PENDING trong Use Case.
- Ngưỡng từng lần dự đoán không phải cấu hình có thể sửa. Chưa có API cài đặt. Các chỉ số chưa có hiển thị “Chưa có dữ liệu”. Không đưa đường dẫn tệp mô hình hay mật khẩu đã băm vào DTO hiển thị.
- Các kịch bản, đặc trưng, nhãn, SHAP, mô hình và dữ liệu lịch sử là giả lập. Số tên miền phụ ước tính theo dấu chấm. Không có suy luận mạng. Các lượt đang xử lý trong bộ mẫu dùng để minh họa và không tự hoàn thành.
- Phân quyền trình duyệt chỉ hỗ trợ trải nghiệm. Dữ liệu giả của các vai trò cùng nằm trong tab để trình diễn. Backend phải kiểm tra từng bản ghi và chỉ trả dữ liệu được quyền xem.
