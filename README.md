# PhishGuard • Nhóm 8 | Docker trên máy mỗi thành viên

Bản thực hành tuần 2. Mỗi máy có dữ liệu riêng. Chỉ mở website và API trên máy chạy Docker. Hãy dùng URL thử .test. Phần trăm là điểm quy tắc minh họa, chưa phải xác suất XGBoost.

## 1. Chuẩn bị

Windows cần Docker Desktop đang chạy Linux containers và PowerShell. Không cần tự cài Python, Node.js hay PostgreSQL cho bản Docker này. Lần đầu cần mạng để tải image và thư viện. Giải nén ZIP vào C:\ để có C:\PhishGuard-Team. Nếu bị lồng thư mục, mở đúng thư mục chứa README.md, init.cmd, compose.yaml và hai thư mục mã nguồn. Trong VS Code chọn File → Open Folder rồi Terminal → New Terminal.

Dừng Uvicorn và Next.js đang chiếm 8000 và 3000 bằng Ctrl+C trong các terminal cũ. Dừng Playwright nếu đang chạy. PostgreSQL Windows vẫn chạy được. Nếu trước đó đã dùng Compose riêng của Backend, dừng dự án cũ trong Docker Desktop. Giữ lại volume.

~~~powershell
Set-Location C:\PhishGuard-Team
Get-ChildItem -Name
docker version
docker compose version
docker info --format '{{.OSType}}'
~~~

Cần thấy cả Client và Server, cùng kết quả linux. Từ đây chạy lệnh ở thư mục gốc. File compose.yaml và init.ps1 bên trong Backend phục vụ hướng dẫn cũ, không chạy chung với bản này.

## 2. Chạy lần đầu

Chạy từng dòng. Nếu có lỗi, đọc mục 6 trước khi tiếp tục.

~~~powershell
.\init.cmd
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
docker compose exec api python -m alembic current
~~~

init.cmd tạo mật khẩu ngẫu nhiên 48 ký tự hex trong .env ở gốc và giữ nguyên file nếu đã có. Không sao chép .env của Backend cũ sang đây. Trên macOS/Linux, thay lệnh init.cmd bằng lệnh dưới trong thư mục gốc, cần openssl.

~~~sh
(umask 077; set -C; key=$(openssl rand -hex 24) && printf 'PG_TEAM_PASSWORD=%s\n' "$key" > .env)
~~~

config --quiet thành công thường không in gì. Đợi db, api, web đều healthy và Alembic báo 002 (head). Nếu Compose không nhận --wait, dùng docker compose up -d --build rồi kiểm tra docker compose ps sau khi máy khởi động xong.

| Dịch vụ | Chức năng | Địa chỉ |
|---|---|---|
| web | Next.js được build với mock tắt | http://localhost:3000 |
| api | FastAPI tự chạy migration | http://localhost:8000/docs |
| db | PostgreSQL 16, dữ liệu trong volume pgdata | db:5432 trong mạng Docker |

Trình duyệt trên máy gọi localhost:8000. API trong container gọi db:5432. Không có cổng PostgreSQL công khai. Không dùng địa chỉ IP máy khác hoặc 127.0.0.1 thay localhost trên trình duyệt vì origin được cấu hình chính xác. Dữ liệu Windows không được tự động chuyển vào Docker.

## 3. Kiểm tra và demo

~~~powershell
(Invoke-RestMethod http://localhost:8000/session).data
docker compose exec api python -m app.cli admin
~~~

Phiên khách mới có current trống và 7 mảng. Tạo admin một lần với email và mật khẩu riêng, tối thiểu 8 ký tự. Khi gõ mật khẩu có thể không thấy ký tự. Tạo user thường bằng nút đăng ký của website.

1. Mở http://localhost:3000 bằng cửa sổ riêng tư mới. Đăng ký, đăng nhập, kiểm tra https://a.test/ và https://a.test/login/verify.
2. Mở Lịch sử, nhấn F5. Hai lượt vẫn còn. Bấm F12 → Network → Fetch/XHR. Kiểm tra /session hoặc /check trả 200 từ cổng 8000.
3. Kiểm tra trực tiếp trong database của Docker.

~~~powershell
docker compose exec db psql -U postgres -d phishguard -c "SELECT check_id, domain, status FROM url_checks ORDER BY check_id DESC LIMIT 5;"
docker compose exec api python -m pytest -q
~~~

Pytest dùng phishguard_test riêng. Các script Playwright và verify_live có quy trình chạy riêng trên máy lập trình với mã của cả hai phía. Không chạy các script này trong container api. Nếu quay lại quy trình Windows cũ, dừng bộ Docker trước để giải phóng cổng.

## 4. Dùng hằng ngày

~~~powershell
docker compose stop
docker compose up -d --wait
~~~

Sau khi khởi động lại, đăng nhập và xác nhận lịch sử vẫn còn. Dữ liệu nằm trong volume. Không dùng down -v hoặc xóa volume nếu cần giữ dữ liệu. Không đổi hoặc xóa .env khi đang dùng volume cũ. Tránh chia sẻ kết quả docker compose config không có --quiet vì có thể chứa mật khẩu.

Sau khi sửa mã hoặc lấy phiên bản mới từ Git, chạy lại docker compose up -d --build --wait. Bản này đóng gói mã lúc build, không tự tải lại khi sửa file. Với frontend, NEXT_PUBLIC_API_BASE_URL và NEXT_PUBLIC_USE_MOCK được đặt trong Dockerfile lúc build. .env.local trên máy được loại khỏi image.

## 5. Chia sẻ cho nhóm

Gửi ZIP gốc cho từng bạn hoặc đưa mã đã rà soát lên repository riêng của nhóm. Không gửi .env, dữ liệu thật, mật khẩu admin hoặc Docker volume. Mỗi người làm mục 1 đến 3 trên máy của mình. Không cần tự tạo bảng, cài npm hoặc pip trên máy Windows. Nếu đã có phiên bản nhóm mới hơn hãy so sánh trước khi gộp, đặc biệt hai script kiểm thử, next.config.ts và các component gắn nhãn rules.

Dự án này cố định tên Compose phishguard-team. Hai bản sao chạy trên cùng Docker Engine mặc định sẽ dùng chung dự án và volume. Không chạy song song. Để dùng chung một website qua Internet cần triển khai riêng trên server với tên miền, TLS, reverse proxy, origin và cấu hình cookie phù hợp, sao lưu dữ liệu và tài khoản DB giới hạn quyền. Bản này dành cho phát triển và demo cục bộ.

## 6. Xử lý lỗi

~~~powershell
docker compose ps -a
docker compose logs --tail 60 db
docker compose logs --tail 60 api
docker compose logs --tail 60 web
Get-NetTCPConnection -State Listen -LocalPort 3000,8000 -ErrorAction SilentlyContinue
~~~

- Thiếu PG_TEAM_PASSWORD. Kiểm tra đang đứng đúng thư mục gốc và chạy init.cmd. Không gửi nội dung .env.
- Không kết nối được engine. Mở Docker Desktop, đợi khởi động và kiểm tra docker version.
- Port is already allocated. Dừng đúng ứng dụng cũ chiếm cổng. Không cần tắt PostgreSQL trên Windows.
- Pull hoặc build thất bại. Phân biệt lỗi mạng tải image, npm ci, pip và npm run build. Chạy docker compose build --progress=plain web hoặc thay web bằng api để xem lỗi chi tiết nếu phiên bản Compose hỗ trợ.
- API không healthy. Xem log db và api, kiểm tra migration và .env ban đầu. Không xóa dữ liệu để thử.
- Website báo 403. Mở đúng http://localhost:3000, thử cửa sổ riêng tư để tránh cookie từ bản cũ.
- Thiếu database test trên volume đã khởi tạo. Kiểm tra docker compose exec db psql -U postgres -l. Chỉ khi thiếu, chạy docker compose exec db createdb -U postgres phishguard_test.
