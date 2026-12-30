# Buổi demo 5 phút cho A và C

Chuẩn bị hai hồ sơ trình duyệt riêng, một user mới và một admin tạo bằng CLI. Dùng chế độ rules, đã áp bản vá. Chỉ nhập chuỗi vào form, không truy cập các URL thử.

| Phút | A thực hiện | C chỉ ra bằng chứng |
|---|---|---|
| 0–1 | Mở trang chủ khi chưa đăng nhập, kiểm tra https://guest.test và F5 | Network có GET /session, ID khách còn sau tải lại |
| 1–2 | Đăng ký, đăng nhập, mở lịch sử | Lịch sử khách không chuyển vào tài khoản. Cookie đổi, người dùng có current riêng |
| 2–3 | Kiểm tra ba ví dụ dưới, mở lịch sử, chi tiết, đọc cảnh báo | Ba lượt còn sau F5. Lọc trong trang không cần gọi API tìm kiếm |
| 3–4 | Báo cáo từ chi tiết, admin duyệt ở cửa sổ khác | POST /report dùng check_id đã có. POST /review đổi trạng thái, kết quả dự đoán giữ nguyên |
| 4–5 | Khóa user, tải lại cửa sổ user. Admin mở khóa | Phiên cũ không lấy lại quyền. Đăng nhập mới xem được lịch sử trước đó |

| Chuỗi nhập | Cách tính | Kết quả theo mặc định |
|---|---|---|
| https://a.test/ | 0 | legitimate, safe, không cảnh báo |
| https://a.test/login/verify | 15 + 15 | legitimate, suspicious, warning |
| http://192.0.2.1/login/verify | 35 + 15 + 15 + 15 | phishing, dangerous, critical |

**Cách nói khi demo**. “Em phụ trách nhận yêu cầu, nhận diện phiên, kiểm tra dữ liệu, lưu lịch sử và nối dịch vụ dự đoán. Tuần này em dùng quy tắc thử nghiệm để kiểm tra toàn bộ luồng. Ví dụ cuối có điểm 0,80 vì bốn dấu hiệu cộng lại. Điểm này chưa cho biết xác suất thực tế hoặc độ chính xác của XGBoost.”

## Tự lần theo một lần bấm

1. F12 → Network → Fetch/XHR. Nhập ví dụ thứ hai. Trong components/scanner.tsx, submit gọi run với action check. services/index.ts gửi `POST /check` và `{"original_url":"https://a.test/login/verify"}`. Cookie được trình duyệt gửi riêng.
2. app/main.py kiểm tra Origin và Content-Type. app/schemas.py kiểm tra body. app/security.py nhận diện phiên. app/routers/checks.py giới hạn lượt rồi gọi check_url. Để tự xem giá trị, mở VS Code tại thư mục Backend, chọn .venv, đặt breakpoint tại `url, domain = normalize(raw)` trong app/services/checks.py. Dừng Uvicorn cũ. Chạy Python Debugger → Module → uvicorn, đối số `app.main:app --port 8000 --no-access-log` hoặc dùng cấu hình F5 kèm theo. Bấm F10 để đi tiếp, F5 để chạy hết. Khi dừng quá 15 giây Frontend có thể timeout, dùng Swagger hoặc PowerShell khi học chậm.
3. services/features.py chuẩn hóa và tính 19 đặc trưng. INSERT url_checks trả check_id. Trạng thái pending rồi processing trong cùng transaction đầu, nên kết nối khác thường chỉ nhìn thấy processing. Commit trước khi chờ E để trả kết nối cho pool.
4. services/predict.py trả quyết định. Transaction tiếp theo kiểm tra lại phiên, ghi url_features, tìm hoặc tạo model_versions, ghi prediction_results và alerts nếu cần, đổi completed. Lỗi dịch vụ có trạng thái failed. Nếu giao dịch ghi kết quả lỗi, rollback rồi đánh dấu failed khi DB còn hoạt động.
5. repositories.build_snapshot chọn dữ liệu theo quyền. Response có check_id và data. lib/adapter.ts kiểm tra cấu trúc, store.tsx thay toàn bộ dữ liệu. Scanner chuyển tới /result/{id}. components/result.tsx tra đúng lượt và dự đoán mới nhất. Trang lịch sử có thể mở /history/{id}.
6. Trong pgAdmin, kết nối đúng database, chạy câu sau. Nếu dùng Docker, host localhost, cổng 5433, user postgres, mật khẩu POSTGRES_PASSWORD trong .env. So sánh check_id với Network. Tìm hàng mới nhất có score 0.30. Lệnh chỉ đọc và không in query URL.

```sql
SELECT c.check_id, c.user_id, c.domain, c.status, f.url_length,
       f.suspicious_keyword_count, m.model_name, m.version,
       p.predicted_label, p.phishing_probability, p.risk_level,
       p.threshold_used, p.risk_threshold_low, p.risk_threshold_high,
       (SELECT count(*) FROM alerts a WHERE a.check_id=c.check_id) AS alerts,
       (SELECT count(*) FROM phishing_reports r WHERE r.check_id=c.check_id) AS reports
FROM url_checks c
LEFT JOIN url_features f ON f.check_id=c.check_id
LEFT JOIN LATERAL (
    SELECT * FROM prediction_results pr WHERE pr.check_id=c.check_id
    ORDER BY pr.predicted_at DESC, pr.prediction_id DESC LIMIT 1
) p ON true
LEFT JOIN model_versions m ON m.model_id=p.model_id
ORDER BY c.check_id DESC LIMIT 10;
```

## Các câu giảng viên có thể hỏi

- **Tại sao hai lần kiểm tra cùng URL lại có ID khác?** check_id định danh lượt, mỗi lần có thời điểm, người gửi và mô hình có thể khác. URL không phải khóa chính.
- **Vì sao có bảy bảng nghiệp vụ mà DB thấy chín bảng?** sessions lưu phiên phía server và alembic_version ghi migration hiện tại. Hai bảng kỹ thuật này không nằm trong snapshot.
- **Khóa ngoại có ngăn hai bộ đặc trưng cho cùng lượt không?** FK chỉ yêu cầu lượt tồn tại. UNIQUE trên url_features.check_id mới giới hạn số bộ. prediction_results không có UNIQUE này nên có thể so sánh nhiều lần dự đoán.
- **Vì sao điểm 0,30 vừa legitimate vừa có cảnh báo?** Ngưỡng phân loại nhị phân là 0,50. Ngưỡng nhắc người dùng kiểm tra lại bắt đầu thấp hơn, từ 0,30.
- **Vì sao không tin user_id do form gửi?** Người gửi có thể thay dữ liệu. Backend suy ra chủ thể từ cookie đã xác minh và kiểm tra chủ sở hữu trong câu SQL. user_id ở /account chỉ là đối tượng admin muốn thay đổi.
- **Hai admin cùng bấm duyệt thì sao?** Giao dịch đầu khóa báo cáo. Giao dịch sau đọc trạng thái đã đổi và trả 409. Một báo cáo không thể được duyệt hai lần.
- **Tại sao LEFT JOIN?** Lượt thất bại có thể chưa có dự đoán. INNER JOIN sẽ làm mất lượt đó khi xem lịch sử.
- **Điểm yếu hiện tại?** Quy tắc chưa được đo trên tập kiểm thử, hậu tố miền còn rút gọn, snapshot tăng theo lịch sử. Nhóm cần xác nhận hợp đồng E, đánh giá mô hình, phân trang và chính sách lưu dữ liệu trước khi triển khai rộng.
