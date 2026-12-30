# Hướng dẫn tích hợp PhishGuard cho Backend

[Quay về trang bắt đầu](../00-DOC-TRUOC.md) · [Hợp đồng đề xuất](../docs/API-CONTRACT.md) · [Đối chiếu CSDL](../docs/FRONTEND-HANDOVER.md)

## 1. Thứ tự triển khai

| Bước | Endpoint và ví dụ | Điều kiện nghiệm thu |
|---|---|---|
| 1 | [GET /session](examples/session.json) | Khách mở được trang chủ. Sau đăng nhập, tải lại trang vẫn xác định đúng tài khoản |
| 2 | [POST /register](examples/register.json) | Tạo user, không cho client cấp quyền admin. UI chuyển đến đăng nhập |
| 3 | [POST /login](examples/login.json) | Tạo phiên. Trả current và hồ sơ tương ứng đang hoạt động trong users. Chặn tài khoản khóa |
| 4 | [POST /logout](examples/logout.json) | Hủy phiên, trả JSON phiên khách. Mở trang cá nhân không xem được dữ liệu cũ |
| 5 | [POST /check](examples/check.json) | Trả check_id ở cấp ngoài và bản ghi cùng ID trong data.url_checks, đúng chủ sở hữu |
| 6 | [POST /report](examples/report.json) | Tạo báo cáo pending. Giữ nguyên mã lượt kiểm tra đã có. Trường hợp URL mới, frontend gọi /check trước |
| 7 | [POST /read](examples/read.json) | Đánh dấu đúng cảnh báo của người nhận. Badge giảm khi đổi từ chưa đọc sang đã đọc |
| 8 | [POST /review](examples/review.json) | Admin chọn approved hoặc rejected, cập nhật reviewed_at và số chờ. Không sửa dự đoán |
| 9 | [POST /account](examples/account.json) | Admin khóa hoặc mở bằng is_active. Kiểm tra lại quyền và chính sách phiên của người bị khóa |

Các tệp examples chứa method, path, body và response để đối chiếu. **Chỉ gửi phần body** nếu có. Khi body là null, không gửi nội dung request. **Chỉ trả phần response**, không bọc thêm response hoặc result. Các ví dụ dùng ID minh họa. Thay chúng bằng ID nhận từ lần chạy thật. Tài khoản admin thử nghiệm phải được nhóm cấp riêng.

## 2. Chạy với API của nhóm

Tại thư mục gốc, sao chép .env.example thành .env.local nếu chưa có tệp cấu hình. Trên PowerShell có thể dùng lệnh sau.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Chỉnh .env.local. Ví dụ khi Backend chạy cổng 8000, các route đặt trực tiếp tại gốc

```dotenv
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

Nếu route thật là /api/v1/session, đặt URL gốc thành http://localhost:8000/api/v1. Không thêm dấu / cuối. Cổng 8000 là ví dụ. Không ghi mật khẩu, chuỗi kết nối CSDL hoặc khóa bí mật vào biến NEXT_PUBLIC. Dừng server bằng Ctrl+C rồi chạy lại npm run dev. Với production, build lại trước khi restart.

Khi cấu hình đúng, hai nút đăng nhập thử và nhãn dữ liệu mô phỏng sẽ biến mất. Trong DevTools → Network, xác minh GET /session có URL đúng. Khi API lỗi, ứng dụng hiển thị lỗi và không tự chuyển sang dữ liệu mẫu. Để quay lại demo, đặt NEXT_PUBLIC_USE_MOCK=true rồi khởi động lại.

## 3. Phiên đăng nhập và quyền

- Frontend dùng fetch với credentials include, Content-Type application/json, cache no-store và timeout 15 giây. Chưa gắn Authorization Bearer. Chốt cơ chế phiên, cookie, CSRF, quy tắc hết hạn và gia hạn trước khi triển khai.
- Khi frontend và API khác origin, cấu hình CORS cho đúng origin frontend, ví dụ http://localhost:3000. Cho phép credentials, GET, POST, OPTIONS và Content-Type. Không dùng origin * cùng credentials. Dùng nhất quán localhost hoặc 127.0.0.1 ở cả hai đầu khi thử trên máy.
- Nếu dùng cookie phiên, Backend thiết lập, xác minh và hủy cookie. Thống nhất HttpOnly, Secure, SameSite theo môi trường. Không dựa vào việc frontend ẩn nút để kiểm soát quyền.
- Khách chỉ xem lượt thuộc phiên của họ. Không lấy tất cả lượt có user_id null. User chỉ xem dữ liệu của mình. Admin mới được xem dữ liệu toàn hệ thống, duyệt và khóa. Kiểm tra role, is_active, quyền sở hữu và trạng thái bản ghi ở mỗi thao tác.
- Không trả password_hash, model_path hoặc bí mật trong dữ liệu JSON lồng nhau. Không ghi đầy đủ URL chứa query, cookie, mật khẩu hoặc mô tả riêng tư vào log. Frontend không tự mở URL cần kiểm tra.

## 4. Hình dạng phản hồi

Sau mỗi lệnh thành công, frontend thay toàn bộ dữ liệu đang hiển thị bằng data mới. Vì vậy phải trả đủ dữ liệu đã lọc theo quyền cho phiên hiện tại, không chỉ trả bản ghi vừa thay đổi. Không dùng 204 với phiên bản này. Ví dụ tối thiểu dành cho khách mới

```json
{"data":{"current":null,"users":[],"model_versions":[],"url_checks":[],"url_features":[],"prediction_results":[],"phishing_reports":[],"alerts":[]}}
```

- current là user_id dạng chuỗi hoặc null. Đây là thông tin phiên. Không thêm cột vào CSDL. Khi có current, users phải có tài khoản tương ứng với role user hoặc admin và is_active=true.
- Luôn có đủ 7 mảng. Từng phần tử phải có đầy đủ khóa DTO. Trường cho phép NULL vẫn phải xuất hiện với giá trị null. ID bigint truyền bằng chuỗi thập phân. Dùng boolean thật, integer dạng số, ngày ISO 8601 có Z hoặc độ lệch múi giờ. Xác suất nhận số hoặc chuỗi thập phân từ 0 đến 1.
- /check trả thêm check_id cạnh data. Xem [ví dụ hoàn chỉnh](examples/check.json). Khóa nối là check_id, mỗi lượt có tối đa một url_features và có thể có nhiều prediction_results. Mỗi dự đoán nối model_id. Frontend dùng predicted_at mới nhất.
- status của lượt gồm pending, processing, completed, failed theo quy ước tạm. risk_level gồm safe, suspicious, dangerous. Trạng thái không nhận diện hoặc dữ liệu dự đoán thiếu không được hiển thị là an toàn. phishing_probability khác accuracy. Không đổi 0.932500 thành 93.25 trước khi gửi.
- Chưa có polling. Nếu xử lý nền, /session cần trả dữ liệu mới sau refresh. Chốt cách báo hoàn thành và API chi tiết trước khi triển khai bất đồng bộ. Khi dữ liệu lớn, nên thống nhất API phân trang và thống kê thay cho snapshot toàn phần.

## 5. Kiểm tra JSON trước khi nối giao diện

Chạy tại thư mục chứa package.json bằng Node 24. Công cụ chỉ đọc tệp và gọi bộ kiểm tra frontend, không gửi request.

```sh
node --experimental-strip-types backend/verify.mjs
```

Để thử phản hồi do Backend tạo, lưu riêng JSON response đã khử dữ liệu nhạy cảm vào response.json ở máy cá nhân. Tên lệnh là tên endpoint không có dấu gạch chéo.

```sh
node --experimental-strip-types backend/verify.mjs check response.json
```

PASS cho biết adapter đọc được cấu trúc. Công cụ không kiểm chứng xác thực, phân quyền, toàn bộ quan hệ nghiệp vụ hay chất lượng AI. Không commit tệp riêng. Để thử UI với phản hồi giả lập trong trình duyệt, xem mục 7 của [biên bản bàn giao](../docs/FRONTEND-HANDOVER.md).

## 6. Chẩn đoán nhanh

| Hiện tượng | Kiểm tra trước |
|---|---|
| Trang chủ dừng ở lỗi tải | GET /session phải trả 200 cho khách và đủ 7 mảng |
| Vẫn có nút đăng nhập thử | Giá trị false phải viết thường. Kiểm tra .env.local nằm cạnh package.json và server đã khởi động lại |
| Đăng nhập xong, refresh bị thoát | Kiểm tra Set-Cookie, cookie request kế tiếp, origin, CORS và GET /session |
| Dữ liệu trả về không hợp lệ | Kiểm tra ID dạng chuỗi, trường bị bỏ thay vì null, dấu thời gian, current và is_active |
| Gửi URL xong không chuyển trang | Kiểm tra check_id ngoài data và bản ghi trùng mã, trùng user_id với current |
| Lịch sử mất sau một thao tác | Đối chiếu toàn bộ snapshot với phản hồi trước đó, đặc biệt các mảng vô tình trả rỗng |
| 401, 403, 404 | Lần lượt kiểm tra phiên, quyền thao tác và sự tồn tại của route hoặc bản ghi |
| Không kết nối, lỗi khác hoặc quá 15 giây | Kiểm tra URL gốc, preflight OPTIONS, dịch vụ đang chạy, thời gian xử lý và JSON phản hồi |

## 7. Nội dung cần thống nhất và gửi lại cho frontend

1. URL gốc dev hoặc staging, đặc tả OpenAPI thực tế, kiểu phiên, CORS, CSRF, mã lỗi và cách thử hai vai trò. Chia sẻ thông tin truy cập qua kênh riêng an toàn.
2. Quyền của khách, vòng đời lượt kiểm tra, enum, dự đoán khi có nhiều mô hình, cấu trúc SHAP và việc xử lý nền.
3. Nơi nhận loại hình lừa đảo và email liên hệ. Hiện form có hai mục nhưng bảng phishing_reports không có cột tương ứng. Frontend chỉ gửi check_id và reason.
4. Ngưỡng trên từng dự đoán không phải cấu hình hệ thống. Trang cài đặt hiện chỉ đọc. Nếu cần thay đổi ngưỡng, chốt API và quyền ghi riêng.
5. Quy tắc lưu, xóa dữ liệu nhạy cảm và giới hạn truy vấn. Nếu API phân trang, gửi mẫu danh sách và thống kê để cùng điều chỉnh frontend.

Nếu Backend đã có hợp đồng riêng, ưu tiên hợp đồng đã thống nhất. Phía frontend sửa services/index.ts, lib/adapter.ts và mapper tương ứng. Không tự thay đổi tên trường hoặc thêm bảng chỉ để khớp gói ví dụ.
