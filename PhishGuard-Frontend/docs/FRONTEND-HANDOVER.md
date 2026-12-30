# PhishGuard · Bàn giao frontend

**Phạm vi đã nghiệm thu** — Frontend mô phỏng trên Chrome và lớp giao tiếp HTTP với phản hồi giả lập. Có thể bàn giao cho nhóm phát triển và trình diễn. Chưa đủ cơ sở để triển khai dịch vụ phát hiện lừa đảo thực tế.

Nguồn đối chiếu là Use Case Diagram, ERD và 7 bảng đọc trực tiếp từ XML của CSDL.docx. Bản kiểm tra giữ nguyên đường dẫn, DTO và request của dự án. Không có thay đổi CSDL hay triển khai Backend. Bảng nghiệm thu ở cuối tài liệu phân biệt phần đã thử với nhóm còn chờ tích hợp.

## 1. Cài đặt và chạy thử

Dùng Node.js 24 và npm 11. Máy kiểm thử chạy Windows, Node 24.20.0, npm 11.19.0. Giải nén ZIP, vào thư mục chứa package.json rồi chạy

```sh
npm ci
npm run dev
```

Mở [localhost:3000](http://localhost:3000). Nếu chưa có cache, lần cài đầu cần kết nối npm. Có thể dùng npm install khi phát triển. Trên PowerShell có thể thay npm và npx bằng npm.cmd và npx.cmd. Không cần .env.local để chạy demo. Dừng dev trước khi chạy bản production trong cùng thư mục.

| Vai trò | Tài khoản mẫu | Mật khẩu mẫu | Đích |
|---|---|---|---|
| Người dùng | user@example.test | Demo1234 | /dashboard |
| Quản trị | admin@example.test | Demo1234 | /admin |

Có nút đăng nhập nhanh trong chế độ mock. Dùng một tab khi chuyển vai trò để giữ dữ liệu. Menu tài khoản → Đặt lại dữ liệu → Xác nhận khôi phục bộ mẫu. Nếu khóa nhầm tài khoản người dùng, đăng nhập admin và mở khóa trong /admin/users.

1. Nhập `https://safe.example.test`, `https://review.example.test`, `https://danger.example.test` để xem ba mức 2,4%, 46,5% và 93,25%.
2. Dùng `https://error.example.test` hoặc `https://timeout.example.test` để kiểm tra giao diện lỗi. URL khác trả kịch bản nghi ngờ cố định.
3. Đăng nhập user, kiểm tra, mở lịch sử, gửi báo cáo. Đăng xuất, đăng nhập admin, mở báo cáo và xác nhận quyết định.
4. Chỉ nhập dữ liệu giả. Không dùng kết quả này để quyết định truy cập URL thật.

## 2. Công nghệ và tổ chức mã

| Thành phần | Vai trò |
|---|---|
| Next.js 16.5.3, React và React DOM 19.3.1 | App Router, điều hướng và render. Webpack cho dev và build |
| TypeScript 5.9.3 strict | DTO, lệnh service và kiểm tra kiểu |
| Tailwind CSS 4.3.5, @tailwindcss/postcss | Tiện ích giao diện và CSS variables |
| @fontsource-variable/inter, lucide-react | Font tiếng Việt cục bộ và biểu tượng |
| next-themes, sonner, recharts | Theme, thông báo phản hồi và biểu đồ |
| ESLint, eslint-config-next, Prettier, @types/node, @types/react, @types/react-dom | Kiểm tra chất lượng và kiểu |
| node:test, playwright-core, Chrome | Kiểm thử logic và trình duyệt |

| Thư mục | Nội dung và thành phần chính |
|---|---|
| app/ | page.tsx theo route, layout.tsx, globals.css, loading.tsx, error.tsx, not-found.tsx, icon.svg |
| components/shell.tsx, store.tsx | Shell, Frame, Account, ThemeToggle, Popup, Modal, Provider, useStore, LoadingSkeleton |
| components/home.tsx, signal.tsx, scanner.tsx | Home, Circuit, Scanner, ScannerPage |
| components/forms.tsx | Auth, Password, ReportPage |
| components/result.tsx, risk.tsx | Result, RiskSummary, RiskMeter, RiskIcon, RiskBadge |
| components/dashboard.tsx, charts.tsx | Dashboard và Charts dùng cùng nguồn số liệu |
| components/records.tsx, ui.tsx | Records, Alerts, Settings, PageHeader, Recent, UrlDisplay, CopyButton, EmptyState và các badge |
| lib/ | types.ts định nghĩa DTO, fields.ts liệt kê trường, adapter.ts kiểm tra response, map.ts định dạng và phân loại |
| services/ | index.ts chọn dịch vụ, mock.ts mô phỏng lệnh, session.ts giữ phiên và lọc bản ghi trước khi trả giao diện |
| public/, docs/, tests/ | Logo SVG, tài liệu, ảnh, wireframe và các kịch bản có thể chạy lại |

## 3. Route, quyền và luồng

| Route | Quyền giao diện | Chức năng |
|---|---|---|
| / | Công khai | Kiểm tra nhanh, ví dụ, FAQ |
| /login, /register | Công khai | Xác thực và đăng ký user |
| /check-url | Công khai | Nhập URL, dán, xóa, gửi và thử lại |
| /result/[id] | Theo bản ghi | ID là check_id. Khách mock chỉ mở lượt khách tạo trong tab. Admin xem toàn hệ thống |
| /dashboard | User | Chỉ số, biểu đồ, bộ lọc thời gian, kiểm tra gần đây |
| /history, /history/[id] | User | Lịch sử cá nhân, tìm kiếm, lọc, sắp xếp, phân trang, chi tiết, kiểm tra lại |
| /report | User | Khách được mời đăng nhập. Admin đi tới /admin/reports |
| /notifications | User | Xem cảnh báo, lọc, đánh dấu đã đọc, mở kết quả |
| /admin | Admin | Thống kê hệ thống, chờ duyệt, phiên bản đang hoạt động |
| /admin/users | Admin | Hồ sơ, khóa và mở khóa có xác nhận |
| /admin/urls | Admin | Gom normalized_url, mở các lần liên quan và chi tiết |
| /admin/history | Admin | Từng lượt, lọc theo tài khoản hoặc khách |
| /admin/reports | Admin | Chi tiết, phê duyệt hoặc từ chối báo cáo đang chờ |
| /admin/settings | Admin | Phiên bản mô hình và chỉ số, chỉ đọc |
| /403, /500, đường dẫn không tồn tại | Mọi vai trò | Giao diện từ chối, lỗi hệ thống, 404 qua not-found.tsx |

Có 18 tệp page.tsx. Màn hình không tìm thấy dùng quy ước Next.js. Truy cập trái quyền hiển thị 403 ở client. Mở trực tiếp /403 trả HTTP 200. Bản ghi không tồn tại hiển thị thông báo trong giao diện. Backend phải trả đúng mã HTTP và kiểm tra quyền trên từng đối tượng trước khi trả dữ liệu.

## 4. Dịch vụ và API cần cung cấp

Luồng xử lý đi từ component qua useStore, lệnh Command và Service tới demo hoặc api. Mọi request HTTP dùng credentials include. Bộ gọi chờ tối đa 15 giây. Không có chuyển sang mock khi API bị lỗi.

| Dịch vụ | Trách nhiệm |
|---|---|
| service, api | Chọn triển khai theo NEXT_PUBLIC_USE_MOCK và gửi request cùng xử lý lỗi |
| demo, seed | Khởi tạo 24 tài khoản, 240 lượt, 19 báo cáo, 3 mô hình và cảnh báo liên kết. Mô phỏng đăng nhập, kiểm tra và thao tác quản trị |
| loadSession, saveSession, scopeSession | Dữ liệu đang dùng trong bộ nhớ, bản rút gọn trong sessionStorage và dữ liệu theo vai trò |
| parseResponse, parseSnapshot | Kiểm tra cấu trúc 7 mảng, trường bắt buộc, NULL, ID, ngày giờ và numeric. Chỉ giữ các trường cấp bản ghi đã định nghĩa |
| visible, prediction, risk | Chọn bản ghi, dự đoán mới nhất và mức hiển thị. Chỉ mục theo snapshot tránh lọc và sắp xếp lại toàn bộ dự đoán cho từng hàng |

**Tất cả endpoint dưới đây là đề xuất của frontend.** Chưa có OpenAPI được nhóm xác nhận. Xem [ví dụ payload](API-CONTRACT.md).

| Endpoint | Body hoặc mục đích |
|---|---|
| GET /session | Trả snapshot theo phiên, cả phiên khách. Cấp dữ liệu đọc cho trang chi tiết, lịch sử, thống kê, hồ sơ, mô hình, cảnh báo và báo cáo |
| POST /register | full_name, email, password. Không gửi confirm_password hoặc role |
| POST /login | email, password |
| POST /logout | Không có body |
| POST /check | original_url. Phải có check_id hợp lệ ở cấp ngoài response và lượt tương ứng trong data.url_checks |
| POST /report | check_id, reason. Backend xác định user_id từ phiên |
| POST /read | alert_id |
| POST /account | user_id, is_active |
| POST /review | report_id, status bằng approved hoặc rejected |

Mỗi lệnh trả JSON dạng `{data: Snapshot, check_id?: string}`. current trong Snapshot là ID phiên dạng chuỗi hoặc null, không phải cột SQL. Cần đủ bảy mảng kể cả khi rỗng. reset chỉ tồn tại trong demo. Phân trang và tổng hợp hiện làm tại client. Khi dữ liệu lớn cần thống nhất API danh sách, chi tiết, tổng hợp và theo dõi tiến độ kiểm tra bất đồng bộ.

### Chuyển sang API thật

1. Sao chép .env.example thành .env.local. Đặt NEXT_PUBLIC_USE_MOCK=false và NEXT_PUBLIC_API_BASE_URL bằng URL gốc do nhóm cung cấp, bỏ dấu / cuối. Không đưa secret vào NEXT_PUBLIC.
2. Nếu Backend khớp hợp đồng đề xuất thì chỉ cần cấu hình. Nếu khác, sửa phương thức, đường dẫn, cookie, chống CSRF và response trong services/index.ts. Không kết nối UI trực tiếp với mock.
3. Đối chiếu lib/types.ts, lib/fields.ts và lib/adapter.ts với OpenAPI đã duyệt. Chuyển đổi tại adapter nếu serializer khác. Chốt enum, chính sách dự đoán và định dạng SHAP trong lib/map.ts. Không đổi tên cột SQL.
4. Khi có API phân trang hoặc xử lý nền, điều chỉnh việc tải lại dữ liệu ở components/store.tsx và lớp dịch vụ. Chỉ sửa components/forms.tsx để gửi thêm thông tin khi nhóm đã thống nhất lược đồ báo cáo.
5. Khởi động lại dev hoặc build lại production. Thử quyền từng bản ghi, 401/403, cookie, CORS, lỗi mạng, thời gian chờ và các response thiếu trường trên môi trường tích hợp. Không dùng tài khoản mẫu với Backend thật.

## 5. Các điểm phải chốt với nhóm

- Use Case có User và Admin. Khách được kiểm tra trong mock do url_checks.user_id cho phép NULL. Quyền nhận lại lượt khách cần được Backend xác nhận. Luồng hiện tại chuyển URL qua bộ nhớ tới form khi đăng nhập từ kết quả khách, rồi tạo lượt của tài khoản trước khi gửi.
- Form bắt buộc chọn loại hình và email liên hệ. phishing_reports không có hai cột đó. ReportFormValues giữ thông tin giao diện. CreatePhishingReportRequest chỉ chứa check_id và reason. Không ghép email vào reason.
- CSDL mặc định pending, sơ đồ dùng PENDING, APPROVED, REJECTED. Mapper không phân biệt hoa thường. Khóa/mở khóa dùng is_active. Phê duyệt không sửa dự đoán.
- Cấu hình chỉ đọc. Không thấy bảng cấu hình ngưỡng. threshold_used, risk_threshold_low và risk_threshold_high thuộc từng dự đoán. Cần API cấu hình riêng nếu nhóm muốn cho phép ghi.
- Quy tắc tối thiểu 8 ký tự khi đăng ký và enum role, status, risk_level, severity là quy ước giao diện chờ xác nhận. alerts bổ sung cho luồng cá nhân theo ERD.

## 6. Đối chiếu CSDL và ERD

Đã đối chiếu 76 cột, trong đó 74 trường đi qua DTO. Hai trường nội bộ chỉ xuất hiện trong tài liệu mapping. Numeric là number hoặc chuỗi thập phân. OptionalMetric cho phép null. Dữ liệu tỷ lệ được kiểm tra trong miền 0–1 theo quy ước API. Giá trị bigint truyền dưới dạng chuỗi để tránh mất độ chính xác. timestamptz dùng ISO có múi giờ. jsonb nhận unknown, có thể null. Thiếu khóa khác với có khóa mang giá trị null.

- users nối url_checks, phishing_reports và alerts qua user_id có thể null.
- url_checks nối tối đa một url_features do check_id duy nhất, nhiều prediction_results, nhiều phishing_reports và nhiều alerts.
- model_versions nối nhiều prediction_results qua model_id. Nếu có nhiều dự đoán, chọn predicted_at mới nhất. Thống kê chỉ đếm một lần cho mỗi check_id.
- status mô tả xử lý. risk_level quyết định nhãn rủi ro. Chỉ lượt completed có dự đoán và xác suất hợp lệ mới được gán nhãn đã biết. phishing_probability thuộc dự đoán, accuracy thuộc mô hình. Không suy luận rủi ro từ severity hay tự đặt ngưỡng cho dữ liệu thật.

### users → User

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| user_id | bigint | PK | Không | Tự tăng | string |
| full_name | varchar(100) | – | Không | – | string |
| email | varchar(150) | UQ | Không | – | string |
| password_hash | text | – | Không | – | Chỉ Backend |
| role | varchar(20) | – | Không | 'user' | string |
| is_active | boolean | – | Không | true | boolean |
| created_at | timestamptz | – | Không | now() | string |
| updated_at | timestamptz | – | Không | now() | string |

### model_versions → Model

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| model_id | bigint | PK | Không | Tự tăng | string |
| model_name | varchar(100) | – | Không | – | string |
| version | varchar(50) | – | Không | – | string |
| algorithm | varchar(50) | – | Không | – | string |
| accuracy | numeric(7,6) | – | Có | – | OptionalMetric |
| precision_score | numeric(7,6) | – | Có | – | OptionalMetric |
| recall_score | numeric(7,6) | – | Có | – | OptionalMetric |
| f1_score | numeric(7,6) | – | Có | – | OptionalMetric |
| roc_auc | numeric(7,6) | – | Có | – | OptionalMetric |
| model_path | text | – | Có | – | Chỉ Backend |
| is_active | boolean | – | Không | false | boolean |
| created_at | timestamptz | – | Không | now() | string |

### url_checks → Check

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| check_id | bigint | PK | Không | Tự tăng | string |
| user_id | bigint | FK | Có | – | string hoặc null |
| original_url | text | – | Không | – | string |
| normalized_url | text | – | Không | – | string |
| domain | varchar(255) | – | Có | – | string hoặc null |
| status | varchar(20) | – | Không | 'pending' | string |
| checked_at | timestamptz | – | Không | now() | string |

### url_features → Features

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| feature_id | bigint | PK | Không | Tự tăng | string |
| check_id | bigint | FK, UQ | Không | – | string |
| url_length | integer | – | Có | – | number hoặc null |
| domain_length | integer | – | Có | – | number hoặc null |
| path_length | integer | – | Có | – | number hoặc null |
| query_length | integer | – | Có | – | number hoặc null |
| dot_count | integer | – | Có | – | number hoặc null |
| hyphen_count | integer | – | Có | – | number hoặc null |
| underscore_count | integer | – | Có | – | number hoặc null |
| at_symbol_count | integer | – | Có | – | number hoặc null |
| slash_count | integer | – | Có | – | number hoặc null |
| digit_count | integer | – | Có | – | number hoặc null |
| digit_ratio | numeric(7,6) | – | Có | – | OptionalMetric |
| subdomain_count | integer | – | Có | – | number hoặc null |
| domain_hyphen_count | integer | – | Có | – | number hoặc null |
| has_ip | boolean | – | Có | – | boolean hoặc null |
| has_at_symbol | boolean | – | Có | – | boolean hoặc null |
| keyword_count | integer | – | Có | – | number hoặc null |
| suspicious_keyword_count | integer | – | Có | – | number hoặc null |
| has_suspicious_keyword | boolean | – | Có | – | boolean hoặc null |
| has_https | boolean | – | Có | – | boolean hoặc null |
| feature_values | jsonb | – | Có | – | unknown, cho phép null |
| created_at | timestamptz | – | Không | now() | string |

### prediction_results → Prediction

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| prediction_id | bigint | PK | Không | Tự tăng | string |
| check_id | bigint | FK | Không | – | string |
| model_id | bigint | FK | Không | – | string |
| predicted_label | varchar(20) | – | Không | – | string |
| phishing_probability | numeric(7,6) | – | Không | – | Numeric |
| risk_level | varchar(20) | – | Không | – | string |
| threshold_used | numeric(7,6) | – | Có | – | OptionalMetric |
| risk_threshold_low | numeric(7,6) | – | Có | – | OptionalMetric |
| risk_threshold_high | numeric(7,6) | – | Có | – | OptionalMetric |
| shap_explanation | jsonb | – | Có | – | unknown, cho phép null |
| predicted_at | timestamptz | – | Không | now() | string |

### phishing_reports → Report

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| report_id | bigint | PK | Không | Tự tăng | string |
| check_id | bigint | FK | Không | – | string |
| user_id | bigint | FK | Có | – | string hoặc null |
| reason | text | – | Có | – | string hoặc null |
| status | varchar(20) | – | Không | 'pending' | string |
| reported_at | timestamptz | – | Không | now() | string |
| reviewed_at | timestamptz | – | Có | – | string hoặc null |

### alerts → Alert

| Cột | SQL | Khóa | NULL | Mặc định | DTO |
|---|---|---|---|---|---|
| alert_id | bigint | PK | Không | Tự tăng | string |
| check_id | bigint | FK | Không | – | string |
| user_id | bigint | FK | Có | – | string hoặc null |
| alert_type | varchar(30) | – | Không | – | string |
| message | text | – | Không | – | string |
| severity | varchar(20) | – | Không | – | string |
| is_read | boolean | – | Không | false | boolean |
| created_at | timestamptz | – | Không | now() | string |

## 7. Kết quả audit và cách tái hiện

Chạy trong thư mục gốc sau khi cài thư viện. Dùng Chrome đã cài trên máy. Các bài thử trình duyệt tạo ngữ cảnh mới. Chỉ chạy với dữ liệu mẫu.

```sh
npm run lint
npx tsc --noEmit
npm run format:check
npm test
npm run build
npm start -- -H 127.0.0.1 -p 3210
```

Trong terminal thứ hai

```sh
npm run test:browser
npm run test:audit
npm run test:visual
```

- Đã cài sạch bằng npm ci --offline --no-audit --no-fund với cache có sẵn trong thư mục tách biệt. Dev Webpack trả HTTP 200 và hiện được ô kiểm tra URL. Production build thành công và chạy tại 127.0.0.1:3210.
- tests/core.mjs đạt 9/9. Kiểm tra 74 trường DTO, gồm thử null và xóa từng khóa, 7 bảng, PK/FK, bigint, xác suất, trạng thái, nhiều dự đoán, tách dữ liệu và lỗi HTTP bằng stub.
- tests/browser.mjs đạt các kịch bản gốc. tests/keyboard.mjs và tests/handover.mjs đạt các luồng mở rộng. Thử riêng việc gửi báo cáo sau refresh và xác minh giữ nguyên check_id.
- tests/visual.mjs chụp 21 trạng thái × 5 kích thước gồm 1440×900, 1280×800, 768×1024, 390×844 và 360×800. Không ghi nhận tràn ngang toàn trang. Có vùng cuộn riêng cho bảng. Các thử nghiệm gốc còn đo ở 430, 1024 và 1920 px. Có thể tạo lại 105 ảnh trong captures/. ZIP giữ 20 ảnh toàn trang và 6 ảnh viewport đại diện.
- Không thấy pageerror, lỗi hydration hay lỗi console ngoài phản hồi HTTP 404 và 500 khi cố ý mở đúng trang lỗi. Script kiểm tra riêng status và tiêu đề của các trang này.
- Đã dùng Playwright chặn request tại trình duyệt để thử cấu hình API, không dựng Backend. Trong bản sao cục bộ đặt NEXT_PUBLIC_USE_MOCK=false, NEXT_PUBLIC_API_BASE_URL=/audit-api trong .env.local. Chạy npm run dev -- -H 127.0.0.1 -p 3298 rồi chạy node tests/api-mode.mjs ở terminal khác. Kịch bản nhận 503, thử lại, kiểm tra POST /check, trường null và xác suất dạng chuỗi. Không có tiện ích demo hoặc bản ghi mock khi API lỗi. Khôi phục .env.local sau thử nghiệm.

### Kết luận 20 hạng mục

| # | Đối chiếu | Kết quả và bằng chứng |
|---|---|---|
| 1 | Use Case | Các nhóm có màn hình và luồng tương ứng. Ghi cấu hình và lưu email, loại hình còn chờ hợp đồng |
| 2 | Tên cột | 74 tên công khai đúng snake_case, hai cột chỉ ở Backend |
| 3 | Kiểu | Kiểm tra TypeScript strict và adapter, giữ ID dạng chuỗi, phân biệt numeric với integer |
| 4 | NULL | Đã kiểm tra null từng trường, không thay null bằng 0 hay false. Cột ngày duyệt dùng định dạng chung |
| 5 | Quan hệ | Unit test duyệt các PK/FK của bộ mẫu, email duy nhất và một feature cho mỗi lượt có dữ liệu |
| 6 | Rủi ro và xử lý | Kiểm tra chéo enum, lượt đang xử lý và thất bại không nhận nhãn an toàn |
| 7 | Xác suất và accuracy | Test 0.932500 hiển thị 93,25% độc lập với accuracy 0.99 |
| 8 | Cột nội bộ | Quét app, components, lib, services không tìm thấy hai định danh nội bộ. Adapter lọc thuộc tính thừa |
| 9 | Tách mock | Component gọi useStore, không import bộ mẫu. Chọn service tại services/index.ts |
| 10 | API | Danh sách tệp và endpoint ở mục 4. Có kiểm thử giả lập HTTP, chưa tích hợp thật |
| 11 | Nút | Đã thử dán, xóa, Enter, sao chép, hiện URL, lọc, phân trang, kiểm tra lại, duyệt, từ chối, khóa, mở khóa, đọc thông báo, reset. Không phát hiện nút hỏng trong các luồng này |
| 12 | Refresh | Thử các trang công khai, cá nhân và quản trị, liên kết trực tiếp kết quả/lịch sử. Giới hạn về dữ liệu demo ở mục 8 |
| 13 | Phân quyền | Đã sửa lọc lượt khách, chặn admin gửi báo cáo, ngăn đọc cảnh báo và gửi báo cáo sai chủ. Có kiểm tra chéo vai trò bằng Chrome |
| 14 | Responsive | Đo chiều rộng tài liệu và đối chiếu ảnh mẫu desktop, tablet, điện thoại |
| 15 | Theme | Đã thử sáng, tối, hệ thống qua media emulation. Có ảnh tối ở trang chủ và quản trị |
| 16 | Console | Bài thử thu console và pageerror. Phân biệt lỗi HTTP dự kiến với lỗi JavaScript |
| 17 | Dependency | Không phát hiện gói trực tiếp thừa khi rà import, cấu hình và scripts. Prettier có lệnh format:check. npm cảnh báo ESLint 9.39.5 hết hỗ trợ. Giữ nguyên dòng phiên bản, nên nâng đồng bộ cùng cấu hình Next ở vòng bảo trì |
| 18 | Lặp mã | Dùng chung adapter, định dạng ngày, chỉ mục dự đoán, khóa gom URL và service phiên. Records và globals.css còn dài, có thể tách theo màn hình khi mở rộng |
| 19 | Dữ liệu và log | Không tìm thấy lệnh console, localStorage thủ công hay HTML thô trong mã ứng dụng. Đã thử chuỗi đánh dấu trong storage. Đọc giới hạn với nội dung tự do dưới đây |
| 20 | README | Đã bổ sung cài sạch, chạy dev, tài khoản mẫu, chuyển chế độ, lệnh kiểm thử và khắc phục lỗi. Đã chạy thử từ bản sao cài sạch |

## 8. Giới hạn và điểm cần xử lý trước triển khai

- **Chỉ dùng thông tin hư cấu.** Mock giữ mật khẩu đăng ký thử trong RAM để so khớp trong lần mở hiện tại, không ghi mật khẩu vào storage hoặc log. Tải lại trang xóa mật khẩu tự tạo, thay tên và email tự đăng ký bằng bí danh. Phiên đăng nhập có thể tiếp tục, nhưng đăng nhập lại bằng tài khoản tự tạo cần đăng ký lại. Dùng hai tài khoản mẫu để trình diễn ổn định.
- SessionStorage giữ một bản rút gọn phục vụ chuyển vai trò. URL do người dùng thêm được ẩn sau khi tải lại, ngoại trừ tên miền mẫu cho phép. Ứng dụng không sao chép hoặc kiểm tra lại chuỗi đã che. Có thể báo cáo bản ghi của chính mình qua check_id. Nếu trình duyệt chặn storage thì demo chỉ tồn tại trong RAM.
- Mô tả báo cáo trong phiên được che một số mẫu như email, URL, chuỗi số dài và một số khóa thông dụng. Văn bản tự do còn lại vẫn có thể chứa thông tin riêng tư. Đây không phải cơ chế bảo mật dữ liệu thực. next-themes có thể lưu lựa chọn giao diện. Không dùng máy dùng chung để nhập thông tin thật.
- Frontend không thể bảo vệ dữ liệu đã gửi tới trình duyệt. Backend cần lọc kết quả theo phiên, kiểm tra quyền bản ghi, không trả cột nội bộ kể cả trong JSON lồng nhau, xác thực đầu vào và quyết định chính sách lưu giữ. Phiên mock cùng tab không phải phân quyền máy chủ.
- Chưa có Backend, CSDL, mô hình thật, polling hay API ghi cấu hình. Kết quả giả lập không đánh giá an toàn của URL thực. Khi có OpenAPI cần đối chiếu lại schema và quyền. Chưa kiểm thử Safari, Firefox, thiết bị vật lý hoặc trình đọc màn hình. Chưa có chứng nhận WCAG hay đánh giá an toàn sản xuất.

## 9. Ma trận nghiệm thu

PASS chỉ dành cho phạm vi có căn cứ kiểm tra. FAIL dành cho trường hợp được thử và còn sai ở bản cuối. CHƯA KIỂM TRA dành cho phần thiếu hệ thống hoặc môi trường tương ứng.

| Nhóm | Trạng thái | Bằng chứng |
|---|---|---|
| Cài sạch, lint, TypeScript, định dạng và build | PASS | npm ci từ cache, dev HTTP 200, lint, tsc, Prettier và Next build |
| DTO, NULL, quan hệ và mapper | PASS | 9 nhóm test Node và bảng đối chiếu CSDL |
| Trang chủ và kiểm tra URL mô phỏng | PASS | Dán, xóa, 3 ví dụ, URL sai, timeout, lỗi, không gọi trang đích |
| Kết quả, che query, sao chép, tải lại | PASS | Chrome, bản ghi thiếu dự đoán, URL dài, liên kết trực tiếp |
| Đăng ký, đăng nhập, đăng xuất và giữ quyền giao diện | PASS | Tài khoản mới trong phiên, kiểm tra chéo vai trò, khóa/mở khóa, reset |
| Dashboard, lịch sử và thông báo | PASS | Đối chiếu bộ đếm, khoảng ngày, tìm, lọc, phân trang, đã đọc |
| Gửi và duyệt báo cáo theo DTO hiện có | PASS | Tạo mới, dùng lại lượt, duyệt, từ chối, kiểm tra số chờ |
| Quản trị người dùng, URL và lịch sử toàn hệ thống | PASS | Khóa, mở, xem các lượt liên quan, lọc khách |
| Xem cấu hình và chỉ số mô hình | PASS | Mở trang, trạng thái chỉ đọc, chỉ số null |
| Responsive, theme, refresh, bàn phím trong Chrome | PASS | 105 ảnh, script keyboard, visual và handover |
| Adapter HTTP với phản hồi giả lập | PASS | Stub fetch và Playwright trong chế độ API |
| Lưu email liên hệ, loại hình và ghi ngưỡng | CHƯA KIỂM TRA | Thiếu hợp đồng, hiện không gửi hoặc ghi các trường này |
| Backend thật, bảo vệ phiên và quyền tại máy chủ | CHƯA KIỂM TRA | Chưa được cung cấp môi trường tích hợp |
| Mô hình AI, SHAP thật và độ chính xác | CHƯA KIỂM TRA | Chỉ có dữ liệu mẫu |
| Thiết bị vật lý, Safari, Firefox, công nghệ hỗ trợ | CHƯA KIỂM TRA | Mới chạy Chrome headless |
