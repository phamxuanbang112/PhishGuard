# PhishGuard • Backend tuần 2 | Nhóm 8

**Mục tiêu buổi đầu** là mở giao diện Next.js, kiểm tra hai URL, tải lại trang và tìm đúng hai dòng trong PostgreSQL. Thời điểm này tài khoản, phiên, lịch sử và báo cáo được lưu thật. Mức rủi ro do quy tắc minh họa tính. Chỉ nhập URL thử, tránh link chứa thông tin riêng tư.

## 1. Sắp xếp dự án trên Windows

1. Cài VS Code, Git for Windows và Node.js 24. Chọn thêm Docker Desktop với Linux containers cho cách A hoặc Python 3.12 (kèm Python Launcher) và PostgreSQL 16 có pgAdmin cho cách B. Khởi động lại Terminal sau khi cài. Cài tiện ích Python của Microsoft trong VS Code nếu muốn đặt breakpoint.
2. Tạo `C:\PhishGuard`. Giải nén ZIP backend và ZIP Frontend của B vào đây. Đặt bản vá bên cạnh hai thư mục. Kiểm tra trực tiếp có `PhishGuard-Backend\alembic.ini` và `PhishGuard-Frontend\package.json`. Nếu giải nén thành hai lớp trùng tên thì đưa thư mục bên trong ra một cấp. Giữ thư mục `PhishGuard-Frontend\backend` của B vì đó là tài liệu và bộ kiểm tra JSON.
3. Mở VS Code → File → Open Folder → `C:\PhishGuard`. Mở Terminal → New Terminal, chọn PowerShell. Kiểm tra bằng các lệnh dưới đây. Dùng `npm.cmd` để tránh lỗi PowerShell chặn npm.ps1.

```powershell
cd C:\PhishGuard
node -v
npm.cmd -v
git --version
Test-Path .\PhishGuard-Backend\alembic.ini
Test-Path .\PhishGuard-Frontend\package.json
```

Hai dòng cuối phải hiện True. Chọn **một** trong hai cách dưới đây. Cách B tiện nhất nếu cậu muốn học bằng debugger và đã cài PostgreSQL tuần 1.

## 2A. Docker Desktop

Mở Docker Desktop và đợi engine chạy. Trong terminal Backend chạy lần đầu như sau.

```powershell
cd C:\PhishGuard\PhishGuard-Backend
docker compose version
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\init.ps1
docker compose up -d --build
docker compose ps
docker compose logs --tail 30 api
docker compose exec api python -m alembic current
docker compose exec api python -m app.cli admin
```

`init.ps1` chỉ tạo .env mới với mật khẩu ngẫu nhiên, không ghi đè file cũ. Có thể đọc script trước khi chạy. Không gửi .env cho nhóm. PostgreSQL dùng cổng 5433 của máy, 5432 bên trong mạng Docker. Compose tự tạo phishguard, phishguard_test khi volume mới và tự chạy migration. Kết quả dự kiến là `002 (head)`. Nhập tên, email quản trị và mật khẩu riêng từ 8 đến 256 ký tự. Khi gõ mật khẩu, màn hình không hiện ký tự. User thường đăng ký trên giao diện hoặc dùng `docker compose exec api python -m app.cli user`.

Nếu volume đã tồn tại mà thiếu DB test, kiểm tra `docker compose exec db psql -U postgres -l`. Chỉ khi thiếu mới chạy `docker compose exec db createdb -U postgres phishguard_test`. Không đổi mật khẩu trong .env của volume đã khởi tạo. Xong bước này chuyển tới mục 3.

## 2B. Chạy trực tiếp bằng Python và PostgreSQL

**Tạo hai database riêng.** Trong pgAdmin, mở Servers → PostgreSQL → Databases, chọn database postgres, mở Query Tool. Chạy từng câu riêng với Auto-commit bật. Nếu tên đã có dữ liệu, chọn tên dự án mới và thay tên tương ứng ở .env. DB test phải có đuôi `_test`.

```sql
CREATE DATABASE phishguard;
```

```sql
CREATE DATABASE phishguard_test;
```

Nếu muốn tận dụng DB đã tạo tuần 1, đọc mục 7 trước khi migration. Cách dễ nhất để học là tạo DB trống mới. Alembic đã chứa SQL tuần 1.

**Chuẩn bị Python.** Chạy từ terminal Backend.

```powershell
cd C:\PhishGuard\PhishGuard-Backend
py -3.12 --version
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Nếu .env đã tồn tại, bỏ qua lệnh sao chép. Mở .env bằng VS Code, thay REPLACE_ME trong cả DATABASE_URL và TEST_DATABASE_URL bằng mật khẩu tài khoản PostgreSQL của cậu. Kiểm tra đúng tên user, host, port, tên DB. Nếu mật khẩu có ký tự đặc biệt hãy mã hóa phần mật khẩu trong URL, ví dụ `@` thành `%40`, `#` thành `%23`, `/` thành `%2F`, `%` thành `%25`. POSTGRES_PASSWORD chỉ dùng cho Docker. Để `PREDICTION_MODE=rules`.

**Tạo bảng, tạo admin và chạy.** Cùng thư mục Backend, dùng đúng Python của .venv xuyên suốt.

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m app.cli admin
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000 --no-access-log
```

Cần thấy `002 (head)` và Uvicorn đang chạy. Admin do cậu tạo, không có mật khẩu mặc định. Để tạo user thử qua terminal khác dùng `.\.venv\Scripts\python.exe -m app.cli user`. Lần sau chỉ chạy lại Uvicorn, trừ khi có migration mới. Trong VS Code bấm Ctrl+Shift+P → Python: Select Interpreter → chọn Python trong .venv.

## 3. Kiểm tra Backend trước khi mở giao diện

Mở [Swagger](http://localhost:8000/docs) để xem 9 API. Mở [session](http://localhost:8000/session) trong cửa sổ riêng tư mới. Kết quả đầu tiên có current null và 7 mảng rỗng. POST từ Swagger chạy ở origin 8000 có thể bị 403 theo cấu hình chỉ cho phép 3000. Để dùng Try it out cục bộ, đặt `ORIGINS=http://localhost:3000,http://localhost:8000` rồi khởi động lại API. Gọi logout bằng PowerShell hoặc Frontend vì Swagger có thể bỏ Content-Type khi không có body.

Thử trực tiếp từ terminal PowerShell mới. Cờ WebSession giữ cookie giữa các lệnh. Đây là phiên PowerShell riêng với trình duyệt.

```powershell
$base = "http://localhost:8000"
$h = @{ Origin = "http://localhost:3000" }
Invoke-RestMethod "$base/session" -SessionVariable pg
$body = @{ original_url = "https://a.test/login/verify" } | ConvertTo-Json
$r = Invoke-RestMethod "$base/check" -Method Post -WebSession $pg -Headers $h -ContentType "application/json" -Body $body
$r.check_id
$r.data.prediction_results | Format-Table
(Invoke-RestMethod "$base/session" -WebSession $pg).data.url_checks
Invoke-RestMethod "$base/logout" -Method Post -WebSession $pg -Headers $h -ContentType "application/json"
```

Dự kiến nhận ID, điểm 0.30, nhãn legitimate, mức suspicious. Vì đây là khách nên không có cảnh báo riêng.

## 4. Nối Frontend của B

Mở terminal Frontend khác. Bản vá chỉ sửa nhãn ở 2 component để tránh hiểu sai điểm thử nghiệm. Có thể dùng git apply cả khi thư mục chưa git init. Nếu lệnh kiểm tra báo lỗi thì dừng áp bản vá, kiểm tra đúng phiên bản B và xem có phải đã áp rồi hay chưa. ZIP gốc của B vẫn nguyên vẹn.

```powershell
cd C:\PhishGuard\PhishGuard-Frontend
git apply --check ..\PhishGuard-Frontend.patch
git apply ..\PhishGuard-Frontend.patch
npm.cmd ci
node --experimental-strip-types backend/verify.mjs
```

Tạo hoặc mở `C:\PhishGuard\PhishGuard-Frontend\.env.local` trong VS Code. Giữ nguyên cấu hình khác, đặt mỗi khóa sau đúng một lần, không có dấu / ở cuối URL.

```dotenv
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

Chạy `npm.cmd run dev` từ terminal Frontend. Sau mỗi lần sửa .env.local hãy Ctrl+C rồi chạy lại. Mở [trang chủ](http://localhost:3000). Dùng localhost cho cả hai phía. Bấm F12 → Network → Fetch/XHR, tải lại, tìm GET /session tại cổng 8000. Không thấy request này thì kiểm tra mock và vị trí .env.local. Chỉ lệnh verify mẫu đạt chưa chứng minh hai bên đã kết nối.

**Thử ngay.** Đăng ký tài khoản mới, đăng nhập, nhập `https://a.test/` rồi `https://a.test/login/verify`. Vào Lịch sử, tải lại. Phải còn 2 lượt. Trang Thông báo có một cảnh báo. Mở cửa sổ ẩn danh để đăng nhập admin, tránh dùng chung cookie với user. Tiếp tục với [kịch bản demo và câu hỏi bảo vệ](docs/DEMO.md).

## 5. Dừng, chạy lại và kiểm thử

- Frontend và Python trực tiếp dùng Ctrl+C. Khi mở lại, bật PostgreSQL, chạy Uvicorn ở mục 2B rồi npm ở mục 4. Không tạo lại DB hoặc admin.
- Docker dùng `docker compose stop` rồi `docker compose up -d` tại Backend. Khi đổi .env hoặc mã nguồn, dùng `docker compose up -d --build --force-recreate api`. Giữ volume, tránh lệnh xóa volume.
- Từ Backend, Python trực tiếp dùng các lệnh dưới. Script live cần Node 24 trên máy và thư mục B nằm cùng cấp. Nó tự chạy API thử ở 18080, chỉ ghi vào DB test. Không cần dừng API chính để chạy hai lệnh này.

```powershell
cd C:\PhishGuard\PhishGuard-Backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts\verify_live.py
```

Với Docker chạy `docker compose exec api python -m pytest -q`. Để chạy verify_live trên máy Windows cùng DB Docker, tạo .venv và cài requirements như mục 2B, giữ .env đã tạo ở 2A với cổng 5433 rồi chạy script trên máy vì container API không chứa Node. [Chi tiết kiểm thử](docs/TESTS.md).

## 6. Những lỗi hay gặp

| Triệu chứng | Kiểm tra và xử lý |
|---|---|
| py hoặc npm không được nhận diện | Cài đúng công cụ, đóng mở VS Code rồi thử py -0p và node -v |
| Không tìm thấy app, alembic.ini | Chạy `Get-Location` và `dir`, chuyển vào đúng thư mục Backend |
| Connection refused hoặc 503 | Kiểm tra dịch vụ PostgreSQL, đúng port 5432 hoặc 5433, thử alembic current và kiểm tra logs api |
| password authentication failed | Kiểm tra mật khẩu PostgreSQL, mã hóa ký tự đặc biệt trong URL và tài khoản đăng nhập DB |
| relation already exists | Dừng, kiểm tra có phải DB tuần 1 hay database khác. Xem mục 7 |
| 401, lịch sử trống | Phiên hết hạn, đã logout, bị khóa hoặc dùng khác host. Đăng nhập lại và kiểm tra cookie pg_session |
| 403, CORS | Kiểm tra Origin, cổng Next, role, tài khoản có bị khóa. Dùng localhost:3000 đúng như cấu hình |
| 409, 422, 429 | Xem Response trong Network. Kiểm tra trùng email, báo cáo đã xử lý, JSON, hoặc đợi qua cửa sổ 60 giây |
| Port bị chiếm | `Get-NetTCPConnection -LocalPort 8000`. Dừng đúng ứng dụng đang dùng cổng hoặc đồng bộ cổng mới cả hai phía |
| Điểm trống, failed | Nếu dùng ai thì kiểm tra dịch vụ E và hợp đồng. Muốn demo tuần 2 đặt rules rồi khởi động lại, kiểm tra lượt mới |

## 7. Đã có cơ sở dữ liệu tuần 1

SQL gốc có BEGIN và thiếu COMMIT ở cuối. Nếu chạy thủ công, kiểm tra tình trạng transaction của phiên đã chạy và xác nhận bảng tồn tại qua kết nối mới. migrations/week1.sql bỏ BEGIN để Alembic quản lý commit. Không chạy lại SQL gốc trên DB đã có bảng.

1. Dùng pgAdmin Backup rồi Restore sang một DB **bản sao**. Chỉ cấu hình DATABASE_URL tới bản sao. Không dùng DB chính để thử.
2. So sánh schema, khóa, CHECK, index và trigger với `migrations/week1.sql`. Kiểm tra có đủ 7 bảng, chưa có sessions, guest_hash hay lịch sử Alembic. Nếu có Alembic hãy xem current trước. Chỉ stamp khi schema đúng phiên bản SQL đã gửi. Nếu khác, dùng DB mới ở mục 2B.
3. Kiểm tra báo cáo trùng với truy vấn dưới. Nếu có kết quả, thống nhất xử lý các báo cáo với nhóm trước khi thêm chỉ mục. Không tự xóa bản ghi.

```sql
SELECT user_id, check_id, count(*) FROM phishing_reports
WHERE status='pending' AND user_id IS NOT NULL
GROUP BY user_id, check_id HAVING count(*)>1;
```

4. Chỉ trên bản sao đúng tuần 1, từ Backend chạy hai lệnh sau. Stamp ghi nhận 001 đã có, upgrade chỉ bổ sung 002. Các lượt khách cũ không có mã phiên nên chỉ admin thấy. Tài khoản với mật khẩu băm thuật toán cũ cần quy trình đặt lại mật khẩu riêng. Bản này dùng Argon2id.

```powershell
.\.venv\Scripts\python.exe -m alembic stamp 001
.\.venv\Scripts\python.exe -m alembic upgrade head
```

## 8. Đọc mã theo ba lượt

1. Đọc [hợp đồng B–C](docs/INTEGRATION.md) rồi mở app/main.py, routers/auth.py, security.py và repositories.py để hiểu GET /session.
2. Đọc [đặc trưng và dự đoán D–E](docs/AI-CONTRACT.md), đặt breakpoint ở routers/checks.py và services/checks.py. Thử URL thứ hai ở mục 4.
3. Mở [kịch bản bảo vệ](docs/DEMO.md), chạy truy vấn ghép bảng và tự kể lại luồng. File docs/openapi.json được xuất từ ứng dụng, có thể tạo lại với `python -m app.cli openapi` trong môi trường Python đã cài thư viện.
