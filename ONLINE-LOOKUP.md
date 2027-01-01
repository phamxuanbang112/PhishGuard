# PhishGuard · Google Safe Browsing v5 và VirusTotal v3

Bản bổ sung cho V2, chạy trên Docker Desktop với PowerShell. Xem kết quả tại trang chi tiết của một lượt kiểm tra do tài khoản thường của bạn tạo. Không cần đổi database. Khách và Admin không được gửi URL của người khác qua tính năng này.

## 1. Áp dụng patch vào repo V2

Chạy từng bước trong C:\PhishGuard-Git. Kiểm tra git status --short không có thay đổi. Dùng nhánh gốc có sẵn V2. Nếu V2 chưa merge vào main, thay origin/main bằng origin/feature/threat-intelligence-v2. Không tạo lại nhánh nếu đã áp dụng patch.

~~~powershell
Set-Location C:\PhishGuard-Git
git status --short
git fetch origin
git switch --no-track -c feature/google-virustotal origin/main
Test-Path .\PhishGuard-Backend\app\services\reputation.py
git apply --check "$HOME\Downloads\PhishGuard-Online.patch"
git apply --index "$HOME\Downloads\PhishGuard-Online.patch"
git diff --cached --check
git diff --cached --stat
~~~

Nếu Test-Path trả False hoặc lệnh --check báo lỗi thì dừng trước khi áp dụng. Dùng lệnh push chỉ định đúng nhánh ở cuối hướng dẫn.

## 2. Chạy độc lập

Bản V2 hiện có dùng chung cổng. Dừng trước khi thử và luôn dùng -p pg-online khi chạy bản mới. Không dùng .env của V2 cho lab này. Nếu đã có file .env trong thư mục Git, init.cmd sẽ giữ nguyên file đó. Không chia sẻ nội dung của nó.

~~~powershell
Set-Location C:\PhishGuard-V2
docker compose stop
Set-Location C:\PhishGuard-Git
.\init.cmd
git check-ignore .env
docker compose -p pg-online config --quiet
docker compose -p pg-online up -d --build --wait
docker compose -p pg-online ps
docker compose -p pg-online exec api python -m pytest -q -o cache_dir=/tmp/pg-tests
~~~

Không cần khóa thật để chạy test. Phần kết nối ra ngoài được giả lập. Nếu chỉ muốn chạy các test của bản này, thêm -k online vào cuối lệnh pytest. Mở cửa sổ riêng tư tại http://localhost:3000, tạo tài khoản thường và đăng nhập. Kiểm tra https://example.org/ rồi chọn Tra cứu thêm sau khi đồng ý. Trước khi nhập khóa, dự kiến hiện Chưa cấu hình khóa API.

## 3. Tạo khóa cho nghiên cứu phi thương mại

1. Mở https://console.cloud.google.com/ và tạo hoặc chọn dự án PhishGuard. Tìm Safe Browsing API trong APIs & Services > Library. Chọn Enable. Vào Credentials > Create credentials > API key. Đặt hạn chế API chỉ cho Safe Browsing API, lưu và chép giá trị vào .env tại máy. Hướng dẫn tại https://developers.google.com/safe-browsing/v4/get-started. Đọc điều kiện https://developers.google.com/safe-browsing/terms.
2. Mở https://www.virustotal.com/gui/join-us, tạo và xác nhận tài khoản riêng. Đăng nhập, mở menu tài khoản > API key. Xem https://docs.virustotal.com/reference/authentication và https://docs.virustotal.com/reference/public-vs-premium-api. Không dùng chung khóa cá nhân hoặc tạo thêm tài khoản để vượt hạn mức.
3. Chạy notepad .env tại thư mục Git. Giữ nguyên PG_TEAM_PASSWORD. Thêm đúng hai dòng dưới đây và điền khóa sau dấu bằng. Để trống nguồn chưa dùng. Không đưa khóa vào frontend, Git, ảnh chụp hay log.

~~~dotenv
GOOGLE_SAFE_BROWSING_KEY=
VIRUSTOTAL_API_KEY=
~~~

~~~powershell
docker compose -p pg-online up -d --force-recreate --no-deps api
docker compose -p pg-online ps
docker compose -p pg-online exec api python -c "from app.services.online import providers; print({k:p.stats() for k,p in providers.items()})"
~~~

Hai giá trị enabled=True chỉ cho biết khóa có mặt. Chờ api healthy. Đăng nhập bằng tài khoản thường, mở một lượt kiểm tra mới của mình. Chọn Google, VirusTotal hoặc cả hai, kiểm tra địa chỉ hiển thị và xác nhận đồng ý trước khi bấm Tra cứu thêm. Thử lại cùng URL để xem chỉ báo bộ nhớ đệm. Nếu cần xem trang quản trị /admin/sources trên lab mới, tạo tài khoản riêng bằng docker compose -p pg-online exec api python -m app.cli admin.

## 4. Hiểu kết quả và giới hạn

- POST /check/online nhận check_id dạng chuỗi, google và vt dạng boolean, consent=true. Backend lấy URL từ chính lượt của tài khoản đăng nhập. Không nhận địa chỉ tùy ý từ request. API thường /check tiếp tục chạy V2, không tự gọi hai nhà cung cấp.
- Chỉ tra URL công khai. URL chuẩn hóa có thể được gửi nguyên đường dẫn. Base64url của VirusTotal có thể đảo ngược. Bộ lọc chặn IP, tên miền nội bộ phổ biến, URL có query, cổng tùy chỉnh và một số mẫu nhạy cảm nhưng không phát hiện được mọi bí mật. Không nhập URL riêng, tài liệu nội bộ hoặc liên kết đăng nhập, kể cả khi không tra trực tuyến, vì V2 lưu URL gốc.
- Google dùng GET https://safebrowsing.googleapis.com/v5/urls:search. Đọc cả kết quả dương và âm theo cacheDuration. Không dùng cảnh báo quá 30 phút. VirusTotal gọi GET /api/v3/urls/{id}, không POST quét. Báo cáo quá 30 ngày chỉ để tham khảo. Cache VT 10 phút, không tìm thấy 5 phút. Các kết quả online chỉ tạm thời, làm mới trang sẽ quay về mức V2 trong database. Khi tra lại, kết quả mới thay thế lần tra trước, nên chọn cả hai để tổng hợp.
- Ngưỡng đề xuất của nhóm thử nghiệm: Google có cảnh báo hoặc ít nhất 2 công cụ VT báo malicious thì nâng lên Nguy hiểm. Một malicious hoặc ít nhất một suspicious nâng lên tối thiểu Nghi ngờ. Các nguồn không hạ mức V2. Đây là tín hiệu rủi ro web, chưa khẳng định phishing. Không có báo cáo hoặc lỗi nguồn không đồng nghĩa an toàn.
- Giới hạn cục bộ VirusTotal 4 lượt/phút và 500 lượt/24 giờ, Google 20 lượt/phút và 1.000 lượt/24 giờ do bản lab chọn. Bộ đếm và cache ở RAM của một tiến trình, reset khi khởi động lại, không thay thế hạn mức thật của tài khoản. Không dùng để triển khai nhiều worker. Cần kiểm tra lại giấy phép trước khi mở cho công chúng.
- auth: kiểm tra quyền và khóa tại máy. quota: đợi hạn mức được cấp lại. unknown: chưa có báo cáo đủ dữ liệu. private: URL bị giữ lại. stale: dữ liệu quá cũ. timeout, error hoặc busy: thử lại sau. Không gửi khóa khi báo lỗi.

## 5. Gửi PR và trở về bản cũ

~~~powershell
git diff --cached --name-only
git commit -m "feat: add opt-in Safe Browsing and VirusTotal lookups"
git push -u origin feature/google-virustotal
docker compose -p pg-online stop
Set-Location C:\PhishGuard-V2
docker compose start
~~~

Chỉ commit khi đã kiểm tra danh sách file, tránh git add . và không commit .env. Nếu V2 chưa merge, đợi V2 vào main trước khi mở PR mới vào main. Giữ workflow GitHub Actions chạy test giả lập, không cần tạo GitHub Secrets.
