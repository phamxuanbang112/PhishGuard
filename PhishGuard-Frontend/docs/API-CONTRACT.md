# Hợp đồng API đề xuất

Chưa kết nối Backend. Không có endpoint nào trong tài liệu này đã được nhóm xác nhận. Các kiểu đầy đủ nằm ở [lib/types.ts](../lib/types.ts). UI dùng useStore → Service → demo hoặc api → mapper. Thay bộ chuyển đổi HTTP ở [services/index.ts](../services/index.ts) nếu nhóm dùng REST phân trang hoặc hình dạng khác.

## Giao thức hiện tại

Gốc lấy từ NEXT_PUBLIC_API_BASE_URL. JSON UTF-8, credentials include, không cache, chờ tối đa 15 giây mỗi request. Đề xuất cookie phiên HttpOnly do Backend quản lý. Backend cần kiểm tra phiên, CSRF, nguồn CORS, role, is_active và quyền trên từng bản ghi. Khi phiên hết hạn cần thống nhất cơ chế đăng nhập lại. GET /session của khách phải trả snapshot khách để trang công khai hoạt động.

| Phương thức | Đường dẫn | Ví dụ body |
|---|---|---|
| GET | /session | Không có |
| POST | /login | `{"email":"user@example.test","password":"Demo1234"}` |
| POST | /register | `{"full_name":"Minh Anh","email":"anh@example.test","password":"Demo1234"}` |
| POST | /logout | Không có |
| POST | /check | `{"original_url":"https://review.example.test"}` |
| POST | /report | `{"check_id":"241","reason":"Trang yêu cầu mã xác minh"}` |
| POST | /read | `{"alert_id":"9"}` |
| POST | /account | `{"user_id":"1","is_active":false}` |
| POST | /review | `{"report_id":"7","status":"approved"}` hoặc rejected |

reset chỉ hoạt động trong mock. Đăng ký không gửi confirm_password hoặc role. Người thực hiện lấy từ phiên. Không gửi mật khẩu đã băm, đường dẫn nội bộ mô hình, category hay email liên hệ qua API báo cáo.

## Response

Các lệnh trả về HTTP 200 với snapshot đã lọc theo quyền. Ví dụ phản hồi lượt mới đang chờ của khách

```json
{
  "check_id": "241",
  "data": {
    "current": null,
    "users": [],
    "url_checks": [{
      "check_id":"241", "user_id":null,
      "original_url":"https://review.example.test",
      "normalized_url":"https://review.example.test/",
      "domain":"review.example.test", "status":"pending",
      "checked_at":"2026-12-30T08:00:00Z"
    }],
    "prediction_results": [],
    "url_features": [],
    "alerts": [],
    "phishing_reports": [],
    "model_versions": []
  }
}
```

current là user_id dạng chuỗi hoặc null, thuộc lớp giao tiếp, không phải cột CSDL. Khi đã đăng nhập, users phải chứa hồ sơ hiện hành. Các mảng không áp dụng vẫn phải có mặt. /check luôn cần check_id ở cấp ngoài để chuyển trang. Lỗi 401, 403, 404 có thông báo riêng. Lỗi mạng, timeout và HTTP khác được báo tại giao diện, không chuyển sang mock.

## Nội dung cần Backend chốt

1. OpenAPI, phiên đăng nhập, xác nhận email, quy tắc mật khẩu, vai trò và chính sách lưu URL. Không trả toàn bộ dữ liệu hệ thống cho khách hoặc user. Lọc ngay trên máy chủ.
2. Xác nhận enum, kiểu chuỗi bigint, numeric trong [0,1], ISO có múi giờ, trường nullable. Quy tắc chọn một dự đoán nếu có nhiều model. Định dạng SHAP đề xuất là mảng `[{"label":"Độ dài URL","value":-0.08}]`. Adapter chỉ nhận nhãn chuỗi và giá trị số hữu hạn. Chưa diễn giải chiều tác động cho API thật.
3. Chốt vòng đời /check, polling hoặc sự kiện hoàn tất nếu xử lý bất đồng bộ. Hiện cần tải lại để lấy snapshot mới. Thống nhất phân trang, tìm kiếm và thống kê phía máy chủ trước khi mở rộng dữ liệu.
4. Xác nhận danh mục loại hình, nơi gửi email liên hệ, quyền dùng lại check_id của khách, kiểm soát gửi trùng và trạng thái duyệt. Hiện CreatePhishingReportRequest chỉ có check_id và reason.
5. Chốt quyền đọc alerts, quy ước severity, thao tác khóa, API đọc và cập nhật cấu hình ngưỡng. Cần phản hồi đã loại trường bí mật và có dữ liệu chỉ số đánh giá được phép hiển thị.
6. Đối chiếu lib/fields.ts và lib/adapter.ts với OpenAPI trước khi đưa vào sản xuất. Hiện có kiểm tra kiểu, NULL, ID và trường công khai trên snapshot đề xuất. JSON lồng nhau cần quy ước riêng.
