# PhishGuard | Nhóm 8

PhishGuard giúp bạn kiểm tra dấu hiệu lừa đảo trong đường link, xem lịch sử và báo cáo URL đáng ngờ.

> Bản demo chấm điểm bằng quy tắc thử nghiệm. Điểm thấp không đảm bảo đường link an toàn. Dữ liệu của mỗi máy được lưu trữ riêng

## Chạy lần đầu trên Windows

1. Cài [Git](https://git-scm.com/downloads/win) và [Docker Desktop](https://www.docker.com/products/docker-desktop/). Mở Docker Desktop và đợi Docker khởi động xong.
2. Mở PowerShell trong thư mục bạn muốn lưu dự án và chạy lần lượt các lệnh sau.

```powershell
git clone https://github.com/phamxuanbang112/PhishGuard.git
Set-Location PhishGuard
.\init.cmd
docker compose up -d --build --wait
```

Nếu đã tải dự án, hãy mở PowerShell trong thư mục chứa `compose.yaml` và `init.cmd`, rồi chạy hai lệnh cuối. Giữ file `.env` do `init.cmd` tạo trên máy và đừng đưa lên GitHub.

## Thử kiểm tra một URL

Mở [PhishGuard](http://localhost:3000), dán `https://a.test/login/verify` vào ô kiểm tra rồi nhấn **Enter** để kiểm tra mức độ an toàn của đường link. Bạn có thể đăng ký tài khoản và sau đó đăng nhập nếu bạn muốn xem lại lịch sử hoặc gửi báo cáo những đường link độc hại,lừa đảo

## Dừng dịch vụ và khởi động lại

Mở Docker Desktop và chạy lệnh trong thư mục gốc của dự án.

| Bạn muốn | Lệnh PowerShell |
|---|---|
| Dừng ứng dụng và giữ dữ liệu | `docker compose stop` |
| Mở lại ứng dụng | `docker compose up -d --wait` |
| Kiểm tra trạng thái | `docker compose ps` |

Nếu trang chưa mở được, kiểm tra xem cả ba dịch vụ `web`, `api` và `db` đã hiện `healthy` chưa. Nếu gặp lỗi cổng đã được sử dụng, hãy dừng ứng dụng cũ đang chạy trên cổng 3000 hoặc 8000.
