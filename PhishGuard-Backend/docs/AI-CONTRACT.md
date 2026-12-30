# D và E • Hợp đồng đề xuất, chưa xác nhận với dịch vụ thật

## D cung cấp đặc trưng

`app/services/features.py` có normalize(raw) trả (normalized_url, domain) và extract(normalized_url) trả dict. raw đã bỏ khoảng trắng ngoài, tối đa 4096 ký tự. Chỉ HTTP(S), không userinfo, khoảng trắng nội bộ, ký tự điều khiển, dấu gạch chéo ngược hay port ngoài 1–65535. Giữ nguyên bản đã trim trong original_url. Chuẩn hóa scheme và hostname viết thường, IDNA cho host, bỏ dấu chấm cuối tên miền, port mặc định và fragment, thêm / nếu path trống. Giữ hoa thường của path và query. Không truy cập link, tra DNS hoặc theo chuyển hướng. Tên miền quá bất thường có thể bị Backend từ chối dù trình duyệt đọc được.

lex-v1 đếm ký tự trong URL chuẩn hóa, domain là hostname đầy đủ không chứa cổng. Path gồm dấu / đầu. Query bỏ dấu ?. Đếm chữ số ASCII, tỷ lệ làm tròn 6 số lẻ. Tính cả hai dấu / trong giao thức. Đếm subdomain theo số nhãn trừ tên đăng ký và hậu tố. Danh sách ngoại tuyến rút gọn com.vn, edu.vn, gov.vn, net.vn, co.uk, com.au, co.jp, còn lại giả định hậu tố một nhãn. IP có subdomain_count bằng 0. Đây là xấp xỉ, cần D chốt danh sách và đồng bộ lúc huấn luyện.

Mỗi từ khác nhau xuất hiện dưới dạng chuỗi con được đếm một lần, không phân biệt hoa thường. keyword_count dùng login, verify, update, account, secure, bank, pay. suspicious_keyword_count dùng login, verify, update, secure, password, otp. Hai nhóm có giao nhau. Thay công thức cần đổi phiên bản và cập nhật test.

## E nhận POST /predict

Đặt PREDICTION_MODE=ai rồi khởi động lại. AI_URL mặc định http://localhost:8001/predict, Docker gọi host.docker.internal:8001. Có thể đổi cấu hình Compose sang http://ai-service:8001/predict nếu hai service chung mạng. HTTPX chỉ gọi endpoint cố định thuộc danh sách cho phép. Timeout 4 giây mỗi thao tác I/O, không retry, không theo redirect. Frontend chờ 15 giây. E cần trả JSON một lần trong khoảng 4 giây. Timeout HTTPX không phải đồng hồ tổng cho phản hồi truyền nhỏ giọt.

Ví dụ body. **Thứ tự 19 trường bên dưới là thứ tự vector đề xuất**. E truy xuất theo danh sách tên cố định này thay vì dựa vào thứ tự JSONB. Boolean chuyển thành 0/1 khi đưa vào mô hình. Không thêm check_id, nhãn hay thuộc tính quản trị vào vector.

```json
{
  "url": "https://a.test/login/verify",
  "feature_version": "lex-v1",
  "features": {
    "url_length": 27, "domain_length": 6, "path_length": 13, "query_length": 0,
    "dot_count": 1, "hyphen_count": 0, "underscore_count": 0,
    "at_symbol_count": 0, "slash_count": 4, "digit_count": 0,
    "digit_ratio": 0.0, "subdomain_count": 0, "domain_hyphen_count": 0,
    "has_ip": false, "has_at_symbol": false, "keyword_count": 2,
    "suspicious_keyword_count": 2, "has_suspicious_keyword": true, "has_https": true
  }
}
```

Phản hồi mẫu **chỉ để kiểm thử định dạng**, không phải dự đoán đo được.

```json
{"algorithm":"XGBoost","version":"v1","feature_version":"lex-v1","positive_class":"phishing","score":0.76,"shap":null}
```

HTTP 200, đúng các khóa trên. score là số hữu hạn [0,1] của lớp dương phishing, không nhân 100. E phải kiểm tra thứ tự lớp khi lấy predict_proba. version tối đa 50 ký tự chữ số ASCII, dấu chấm, gạch nối hoặc gạch dưới. Khi có SHAP thật, shap là mảng đối tượng có đúng label dạng chuỗi và value dạng số hữu hạn. Không truyền dữ liệu nội bộ. C không tự tạo SHAP hay chỉ số đánh giá. E nên trả 422 nếu sai vector, 503 nếu chưa tải được mô hình. Mọi HTTP khác 200, sai schema, sai phiên bản đặc trưng, lỗi kết nối hoặc timeout sẽ lưu failed, vẫn giữ đặc trưng, không lưu dự đoán hay cảnh báo. Không tự chuyển sang rules. Chưa kiểm chứng giao tiếp với E vì không có mã dịch vụ hoặc trọng số thật trong đầu vào.

## Tuần 2 dùng rules-v1

`app/services/predict.py` cung cấp predict(url, f) trả Decision cho cả hai chế độ. Quy tắc thử nghiệm cộng điểm minh họa. IP +35 vì hostname dạng số, thiếu HTTPS +15, từ 2 tên miền phụ +15, từ 2 dấu gạch ngang trong host +10, URL từ 100 ký tự +10, có @ trong path hoặc query +15, mỗi từ đáng ngờ +15 tối đa +45. Lấy min(tổng,100)/100. Trọng số do C đề xuất để demo cấu trúc và các mốc, chưa hiệu chỉnh trên dữ liệu. Có thể báo nhầm hoặc bỏ sót. Các tên safe, review, danger của mock B không bị gán nhãn cố định.

C làm tròn score đến 6 chữ số thập phân trước khi phân loại và lưu. BINARY mặc định 0.50, từ mốc này trở lên là phishing. LOW=0.30, HIGH=0.70. Dưới LOW là safe, từ LOW tới dưới HIGH là suspicious, còn lại dangerous. Ngưỡng được lưu cùng từng prediction. User nhận warning hoặc critical ở hai mức sau. is_active theo từng họ mô hình phản ánh phiên bản dùng gần nhất, không quyết định chế độ runtime. Chế độ do biến môi trường chọn. Với dữ liệu quy tắc, trường phishing_probability chỉ mang điểm quy tắc. Khi E thay mô hình, kiểm tra lại hợp đồng bằng các URL .test trước khi đổi chế độ.
