# PhishGuard · Rà soát giao diện

## Quyết định thiết kế

| Khu vực | Vấn đề ở phiên bản đầu | Điều chỉnh |
|---|---|---|
| Trang chủ | Bốn biểu tượng nổi và con trỏ trang trí cạnh tranh với ô nhập | Hai đường tín hiệu SVG nối về logo chữ P. Trọng tâm là ô URL, nút quét và ví dụ. Giữ cảnh báo dữ liệu mô phỏng |
| Xác thực | Lặp logo và nhiều khối nền trong form | Dùng đồ họa chung, làm nhẹ phần đăng nhập thử và tăng chiều cao ô nhập |
| Phân tích | Kết luận và xác suất cách xa nhau, khối màu lớn | Đặt cạnh nhau trên desktop, xếp dọc trên điện thoại. Màu tập trung ở biểu tượng, xác suất và khuyến nghị |
| Tổng quan | Bốn thẻ KPI rời, phần giữa biểu đồ tròn để trống | Dải thống kê chia cột, tổng lượt giữa vòng tròn, bớt điểm khi có nhiều ngày, tăng tương phản nhãn trục tối |
| Bảng | Nút bị xuống dòng, trạng thái xử lý và rủi ro trông giống nhau | Giữ chữ trên một dòng, giảm nền nhãn xử lý, đặt hai ngày cạnh nhau, xếp bộ lọc thành hai cột trên điện thoại |
| Thông báo | Nhiều thẻ và nút lớn, số chưa đọc tách dòng | Danh sách có đường phân cách, thao tác đọc dạng chữ, số đếm luôn liền nhau |
| Điều hướng | Breadcrumb dài và menu di động bị ảnh hưởng bởi CSS của header | Rút gọn breadcrumb trên điện thoại, hiển thị điều hướng trong drawer và kiểm tra bàn phím |
| Trạng thái | Khối tải trống và trang lỗi lặp thương hiệu | Khung tải có hình dạng nội dung, trạng thái chờ cho máy quét, trang lỗi nhấn vào mã lỗi và đường về |

## Ảnh chụp trong Chrome

- [Trang chủ 1440 × 900](review/home1440.png) · [Kết quả 1280 × 800](review/risk1280.png)
- [Dashboard 768 × 1024](review/dashboard768.png) · [Tổng quan tối](review/night1440.png)
- [Trang chủ 390 × 844](review/home390.png) · [Lịch sử 360 × 800](review/history360.png)
- [Các ảnh toàn trang](screenshots)

## Phạm vi kiểm tra

Hai lượt chụp sau khi chỉnh sửa trên Chrome headless. Mỗi lượt gồm 21 trạng thái trang ở 5 kích thước, tổng cộng 105 ảnh mỗi lượt. Script kiểm tra chiều rộng tài liệu và lỗi JavaScript, sau đó người thực hiện đối chiếu ảnh theo nhóm màn hình. Không ghi nhận tràn ngang toàn trang ở lượt cuối. Vùng bảng rộng có thể cuộn độc lập. Tệp được giữ lại gồm sáu ảnh theo viewport và hai mươi ảnh toàn trang.

Chạy máy chủ mock ở cổng 3210 theo [hướng dẫn kiểm thử](TESTING.md). Chạy `node tests/visual.mjs ./captures` để tạo lại bộ ảnh và `node tests/keyboard.mjs` để kiểm tra menu, hộp thoại, Escape và sidebar. Dùng `npm run test:browser` cho luồng nghiệp vụ.

Các đối chiếu trên là kiểm tra kỹ thuật và đánh giá thị giác. Chưa đo khả năng nhận biết trong 3 giây bằng người dùng thật, chưa kiểm thử trên thiết bị vật lý hoặc xác nhận WCAG độc lập.
