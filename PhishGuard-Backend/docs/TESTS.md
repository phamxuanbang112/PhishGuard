# Biên bản kiểm thử

Môi trường Linux, Python 3.12.16, PostgreSQL 16.2 chạy cục bộ qua TCP, Node 24.24.0, Next 16.5.3, Chromium headless 158. Các phiên bản Python chính đã cài lại trong venv sạch ở requirements.txt. DB thử độc lập có đuôi _test. Không dùng SQLite. Các script tạo dữ liệu QA, không truncate hoặc reset database.

| Lệnh hoặc bài thử | Kết quả đã quan sát |
|---|---|
| python -m pip install -r requirements.txt | Cài trong môi trường mới thành công |
| python -m alembic upgrade head và current | DB trống lên 002. Đã thử thêm DB khác tạo từ sql.txt có bản ghi, stamp 001 rồi upgrade, giữ bản ghi |
| python -m pytest -q | 31 đạt, 2 cảnh báo deprecation liên quan TestClient/httpx và AnyIO, không có test trượt |
| npm ci và npm run typecheck tại Frontend | Thành công với bản vá |
| node --experimental-strip-types backend/verify.mjs | 9 mẫu của B đạt, chỉ kiểm tra mẫu |
| python scripts/verify_live.py | 9 thao tác thật qua HTTP đạt với adapter và verify.mjs. Dừng rồi mở lại Uvicorn, cookie và cả hai lượt còn nguyên |
| npm run dev và python scripts/browser.py | Chromium dùng API 8000, khách kiểm tra và F5, đăng ký, đăng nhập, hai lượt, lịch sử, chi tiết, đọc cảnh báo, báo cáo, admin duyệt và khóa, F5 về khách. AI ngắt trả trang Thất bại, API ngắt hiện Thử lại |
| python -m app.cli openapi | Xuất docs/openapi.json |

**Lỗi từng gặp và cách khắc phục.** Script live ban đầu gặp cổng tạm chưa giải phóng sau lần restart, đã sửa bước kiểm tra socket và chạy lại đạt. Sandbox Linux không hỗ trợ Unix socket cho Postgres, nên dùng TCP. Next dev trong sandbox không liệt kê được card mạng nên dùng một shim Node tạm trả danh sách rỗng cho os.networkInterfaces. Chromium hệ thống thiếu tệp thực thi nên dùng Chromium headless riêng qua biến CHROMIUM. Các điều chỉnh môi trường thử này không nằm trong bản vá B. Network thực sự gọi API trên localhost. Script trình duyệt không bấm logout, logout được kiểm tra qua HTTP và pytest.

**Giới hạn.** Chưa có dịch vụ E thật. Kiểm tra chế độ AI bằng HTTPX MockTransport với phản hồi đúng, sai, NaN, timeout, 503 và bằng cách tắt dịch vụ khi xem trang kết quả. Chưa đo độ chính xác XGBoost. Chưa chạy Windows, PowerShell hoặc Docker Desktop trong môi trường này. Chưa kiểm thử tải lớn, Safari hoặc thiết bị thật.

## Tự chạy lại

1. Xem README để tạo DB test riêng. Từ Backend chạy `python -m pytest -q` bằng Python .venv. tests/conftest.py kiểm tra tên DB và chạy migration trước khi nhập ứng dụng. Dùng dữ liệu thử riêng, không trỏ tới DB đang dùng.
2. Đặt Frontend đúng tên cạnh Backend. Chạy `python scripts/verify_live.py` tại Backend. Script dùng hai phiên bản tiến trình server nối tiếp trên cổng 18080, tạo admin và user ngẫu nhiên, lấy ID trực tiếp từ phản hồi, truyền JSON gốc qua stdin cho adapter, sau đó dùng file tạm đã ẩn dữ liệu với `node --experimental-strip-types backend/verify.mjs check response.json` và tương tự từng thao tác. File tạm tự dọn, tuyệt đối không lưu phản hồi admin thật để gửi nhóm.
3. Kiểm thử trình duyệt tùy chọn. Bật Next dev cổng 3000 với cấu hình và bản vá ở README. Dừng API chính trên 8000 và E trên 8001. Trong terminal Backend chạy các lệnh dưới đây. Script tự mở API test, cần để trống cổng 8000 và 8001 vì bài cuối cần AI ngắt. Nếu đã có Chromium phù hợp có thể chỉ định đường dẫn thực thi bằng $env:CHROMIUM.

```powershell
.\.venv\Scripts\python.exe -m pip install playwright
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe scripts\browser.py
```

4. Đóng trình duyệt thử, mở lại API chính. Các tài khoản QA chỉ được tạo trong database thử riêng. Các kiểm thử không xóa dữ liệu có sẵn.
