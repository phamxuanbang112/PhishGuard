# PhishGuard Threat Intelligence V2 · Nhóm 8

Bản thử chạy trên Windows với Docker Desktop ở chế độ Linux. Giữ bản cũ ở C:\PG-Lab\demo. Giải nén bản này vào C:\PhishGuard-V2. Đặt PowerShell tại thư mục có compose.yaml, init.cmd và hai thư mục mã nguồn. Dùng compose.yaml ở gốc. Hướng dẫn cũ trong các thư mục thành phần dành cho phiên bản trước.

## 1. Khởi động riêng

Mở Docker Desktop, đợi Engine running. Nếu docker ps báo lỗi pipe, kiểm tra Docker Desktop trước. Tạm dừng bản cũ vì hai bản dùng chung cổng. Volume cũ và file .env cũ vẫn giữ nguyên.

~~~powershell
docker ps
Set-Location C:\PG-Lab\demo
docker compose stop
Set-Location C:\PhishGuard-V2
.\init.cmd
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
~~~

config --quiet thành công thường không in gì. Đợi db, web và api healthy. feeds cần ở trạng thái chạy. Lần đầu cần Internet để tải image và thư viện. Bản V2 dùng dự án phishguard-ti-v2 với PostgreSQL và kho chỉ mục riêng. Không chép .env từ bản cũ. Dùng cửa sổ riêng tư để tránh cookie cũ trên localhost.

## 2. Kiểm thử trước khi nạp nguồn

~~~powershell
docker compose exec api python -m pytest -q -o cache_dir=/tmp/pg-tests
docker compose exec feeds python -m scripts.smoke_v2
docker compose exec api python -m app.services.reputation
~~~

pytest dùng phishguard_test. scripts.smoke_v2 dùng API đang chạy, tạo bốn lượt khách .test trong phishguard của V2 và đọc lại phiên. Chạy lúc không có người khác dùng lab. Script dừng với SKIP nếu đã bật nguồn hoặc đã có trạng thái nhập ngoài. Script tạo dữ liệu tạm cho OpenPhish và PhishTank, thử đúng tệp 87 byte, rồi kiểm tra bản tốt sau lần nhập rỗng. Kỳ vọng dòng PASS V2 cuối cùng. Các dòng empty ở đây là có chủ ý. Khi kết thúc, chỉ mục mẫu tự dọn, lịch sử thử vẫn còn. Các nguồn có thể hiện missing trước khi nạp dữ liệu thật.

## 3. Dùng thử bằng trình duyệt

~~~powershell
'https://demo.test/a' | Out-File -Encoding ascii -NoClobber .\reputation\verified.txt
docker compose exec api python -m app.services.reputation
~~~

Mở http://localhost:3000 trong cửa sổ riêng tư, đăng ký tài khoản thử rồi đăng nhập. Dán https://demo.test/a vào ô kiểm tra, dự kiến Nguy hiểm và trùng danh sách nội bộ. Với https://demo.test/b dự kiến nội bộ không trùng. Không truy cập đích. Lịch sử chỉ phản ánh dữ liệu lúc quét. Tạo lượt mới sau khi thay đổi nguồn.

~~~powershell
docker compose exec db psql -U postgres -d phishguard -c "SELECT check_id,feature_values->>'team' AS team,feature_values->>'openphish' AS openphish,feature_values->>'phishtank' AS phishtank FROM url_features ORDER BY check_id DESC LIMIT 10;"
~~~

Nếu chỉ dùng tệp mẫu, đổi tên verified.txt thành verified.demo.txt để ngừng sử dụng. Chỉ người quản lý thêm URL công khai đã xác minh, mỗi dòng một URL UTF-8.

## 4. Trang quản trị

~~~powershell
docker compose exec api python -m app.cli admin
~~~

Nhập tên, email khác tài khoản thường và mật khẩu riêng từ 8 ký tự. Lúc gõ mật khẩu sẽ không hiện ký tự. Đăng xuất, đăng nhập bằng tài khoản vừa tạo. Mở http://localhost:3000/admin/sources hoặc chọn Nguồn cảnh báo. Trang đọc GET /admin/sources bằng phiên quản trị, tự làm mới mỗi phút. Nút làm mới chỉ đọc trạng thái. Xem thời gian hoạt động của feeds, số URL đang dùng, lần cập nhật, hạn, lần thử và lịch tiếp theo. Nếu tiến trình không ghi nhận hoạt động trong vài phút, xem logs. Trang không cho nhập URL nguồn tùy ý hoặc in khóa.

## 5. Dùng lại tệp 87 byte để kiểm tra

Làm sau bước 2. Chỉ thực hiện nếu tệp vẫn ở Downloads.

~~~powershell
Copy-Item "$HOME\Downloads\online-valid.csv" .\reputation\online-valid.csv
docker compose exec feeds python -m app.feeds import phishtank
docker compose exec api python -m app.services.reputation
~~~

Khi chỉ có tiêu đề, lệnh import báo empty và trả mã 1 để báo từ chối bản cập nhật. Nếu chưa có bản tốt, trạng thái bộ nhớ là missing và last là empty. Trên lượt kiểm tra mới, trường phishtank ghi empty. Nếu đã có bản tốt còn hạn thì tiếp tục dùng bản đó. Tệp CSV.GZ phải giải nén trước. Với tệp mới hợp lệ, thay tệp trong reputation rồi chạy lại lệnh import.

## 6. Bật cập nhật theo lịch khi đủ điều kiện

Mặc định hai nguồn ngoài đều tắt tải tự động. Chỉ sử dụng dữ liệu được phép. Không đưa dữ liệu, .env, khóa ứng dụng hoặc kết quả docker compose config đầy đủ lên GitHub. Không chia sẻ kết quả từ nguồn bị hạn chế cho người ngoài. Từng thành viên tự cấu hình theo quyền sử dụng.

**OpenPhish** — Đọc https://openphish.com/phishing_feeds.html và https://openphish.com/terms.html trước khi bật. Dùng Community Feed cho nghiên cứu cá nhân phù hợp điều khoản. Nếu chỉ muốn nhập thủ công, đặt tệp văn bản UTF-8 mỗi dòng một URL ở reputation\openphish.txt rồi chạy docker compose exec feeds python -m app.feeds import openphish.

**PhishTank** — Xem https://phishtank.org/developer_info.php. Chỉ bật tự động với tài khoản và application key hợp lệ. Thiếu khóa thì dùng cách nhập thủ công ở bước 5. Không cần khóa để chạy kiểm thử offline.

~~~powershell
notepad .env
~~~

Giữ nguyên PG_TEAM_PASSWORD. Thêm hoặc sửa từng dòng tương ứng, không lặp tên biến. Chỉ đặt true khi muốn bật OpenPhish. Để trống hai giá trị PhishTank nếu chưa có khóa. Nếu có, điền tên tài khoản và khóa ngay sau dấu bằng, giữ trên máy.

~~~dotenv
OPENPHISH_ENABLED=true
PHISHTANK_USER=
PHISHTANK_KEY=
~~~

Lưu, đóng Notepad rồi chạy:

~~~powershell
docker compose up -d --force-recreate --no-deps feeds
docker compose logs --tail 30 feeds
docker compose exec api python -m app.services.reputation
~~~

Worker kiểm tra lịch mỗi phút. OpenPhish cách 12 giờ, PhishTank cách 1 giờ kể từ lần thử gần nhất, kể cả lần nhập thủ công hoặc thất bại. Nếu không có lịch sử, nguồn được bật sẽ thử ở lần khởi động. Không cần build lại. Lịch còn hiệu lực sau khi khởi động lại. Kiểm tra thời gian tiếp theo trên trang Admin sau khoảng một phút. Có thể chạy docker compose exec feeds python -m app.feeds tick để kiểm tra các nguồn đã đến hạn. Không ép tải liên tục nếu gặp giới hạn.

Muốn ngừng tải, đổi OPENPHISH_ENABLED=false hoặc để trống khóa tương ứng rồi tạo lại feeds như trên. Bản đã nạp vẫn dùng đến hạn. Nếu cần xóa chỉ mục và trạng thái của riêng một nguồn ngoài sau khi tắt, chạy docker compose exec feeds python -m app.feeds clear openphish hoặc thay openphish bằng phishtank. Thao tác này bỏ bản tốt đang lưu của nguồn đó.

## 7. Đọc kết quả và xử lý lỗi

| Trạng thái | Ý nghĩa và hành động |
|---|---|
| ready | Có URL hợp lệ, nguồn sẵn sàng |
| partial | Đã loại một phần dòng không dùng được. Kiểm tra định dạng |
| missing | Thiếu tệp hoặc chưa có bản được chấp nhận |
| empty | Tệp trắng hoặc CSV chỉ có tiêu đề |
| invalid | Sai cấu trúc, HTML, vượt giới hạn hoặc không có dòng hợp lệ |
| expired | Quá hạn. Dùng bản mới từ nguồn gốc |
| rejected | Tỷ lệ dòng lỗi cao hoặc dữ liệu giảm bất thường. Kiểm tra tệp trước khi thay |
| config | Kiểm tra tên tài khoản và khóa tại máy |
| network / http | Kiểm tra Internet, mã HTTP, hạn mức và quyền truy cập. Với 3xx, dùng bản tải thủ công từ trang chính thức |
| io | Kiểm tra dung lượng, quyền đọc và ghi volume |
| hit / miss | Trùng hoặc không trùng khi đối chiếu. miss không đảm bảo an toàn |
| unavailable | Chưa có dữ liệu dùng được sau khi cập nhật thất bại |

~~~powershell
docker compose ps
docker compose logs --tail 60 feeds api web
docker compose exec api python -m alembic current
~~~

Che thông tin riêng trước khi gửi log. Nếu lỗi cổng, kiểm tra các bản PhishGuard khác còn chạy. Nếu Docker không tìm thấy file compose, kiểm tra lại thư mục hiện tại. Nếu báo trùng tài khoản Admin, dùng tài khoản đã tạo hoặc email mới. Nếu giao diện báo chưa có dữ liệu sau khi nạp, làm mới trạng thái rồi kiểm tra URL bằng lượt mới.

## 8. Trở về bản cũ

~~~powershell
Set-Location C:\PhishGuard-V2
docker compose stop
Set-Location C:\PG-Lab\demo
docker compose start
~~~

Muốn quay lại V2, dừng bản cũ rồi chạy docker compose start ở thư mục V2. Không dùng down -v nếu muốn giữ dữ liệu.

## Cách hoạt động và giới hạn

- Chỉ worker feeds có quyền ghi volume feeddata, API chỉ đọc. Tệp nhóm đọc trực tiếp từ reputation. Worker không nhận URL người dùng. Tệp nguồn ngoài được chuẩn hóa và lưu chỉ mục SHA-256, thay nguyên khối sau kiểm tra. Không tự mở URL bên trong. Database vẫn lưu URL gốc như phiên bản trước, tránh nhập liên kết chứa token hoặc dữ liệu riêng.
- So khớp chính xác URL sau chuẩn hóa, bỏ fragment, giữ giao thức, đường dẫn và truy vấn. Trùng nguồn bất kỳ nâng risk_level thành dangerous. predicted_label và điểm gốc còn nguyên. Mặc định rules. Chưa tích hợp Google, VirusTotal, XGBoost hay SHAP trong lần nâng cấp này.
- Tuổi tối đa tệp nhóm 7 ngày, PhishTank 24 giờ, OpenPhish 36 giờ. Mốc là lúc tải về hoặc thời gian sửa tệp nhập tay, không chứng minh tuổi thật của từng URL. Khi bản mới lỗi, bản trước chỉ được dùng nếu còn hạn. Dữ liệu nội bộ do người vận hành sửa trực tiếp, không có dự phòng tự động.
- Mỗi nguồn giới hạn 128 MiB và 500.000 URL duy nhất. Từ chối nguồn ngoài nếu số dòng bỏ qua vượt 1/4 số URL hợp lệ duy nhất hoặc số URL giảm hơn một nửa so với bản có ít nhất 20 URL. Đây là ngưỡng thử nghiệm. Không thể bảo đảm phát hiện mọi tệp bị cắt. Không tự bỏ kiểm tra khi dữ liệu giảm. CSV dùng các cột url, verified, online với hai giá trị yes.
- Mẫu .test dùng để thử đường đi dữ liệu. Đánh giá độ chính xác phải dùng tập nhãn độc lập. Các lệnh thử không chứng minh nguồn thật đang hoạt động.
