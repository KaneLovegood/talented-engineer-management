# Cache vector và tư vấn tiêu chí xét tuyển

> Đã được mở rộng bởi [MongoDB RAG production](mongodb-rag-production.md).
> MongoDB hiện lưu nội dung/vector bền vững; Redis là cache chuyển tiếp.
> Giới hạn 120 đoạn được mô tả bên dưới là hành vi của phiên bản trước.

## Cache vector

Vector tài liệu được lưu trong Redis với prefix `ai:embedding:v1:` và TTL 30 ngày.
Key là SHA-256 của provider, endpoint, model và chính văn bản gửi đi embedding.
Không đưa API key, dữ liệu hồ sơ hoặc vector câu hỏi cá nhân vào cache này.

Backend nạp lại vector từ Redis vào RAM; chỉ gọi embedding cho đoạn chưa có
hoặc đã thay đổi. Tìm cosine vẫn chạy trong backend, không cần Redis Search.
Giới hạn hiện có là 120 đoạn được lập chỉ mục vector. Cache hết hạn sẽ được tạo lại.
Xóa cache câu trả lời/tri thức không xóa embedding: key theo nội dung cho phép tái sử dụng.
Redis không khả dụng thì hệ thống tiếp tục tạo vector trong RAM hoặc tìm bằng BM25.
Redis production đã cấu hình AOF và volume; không cần migration database.

## Tư vấn nghiệp vụ

Đây là RAG và tra cứu dữ liệu trực tiếp, không phải fine-tuning trọng số model.
Tiêu chí luôn lấy qua dịch vụ xét tuyển hiện có, theo ngành/khóa/phạm vi tài khoản.
Không lưu tiêu chí từng đợt thành quy định cố định trong tài liệu training.

- Câu hỏi về tiêu chí đợt hiện tại và GPA kích hoạt tra cứu dữ liệu đợt.
- Nếu đang xem trang chi tiết đợt, dùng ID đợt đó. Nhiều đợt chưa xác định thì
  yêu cầu chọn; không tự chọn đợt đầu tiên hoặc thay thế một tên không tìm thấy.
- Trả đủ danh mục tiêu chí, điều kiện, trường nhập liệu, minh chứng và cấu hình
  chấm điểm. Snapshot quá dài báo rõ bị rút gọn để model lấy lại qua công cụ.
- GPA 3.2 cần đối chiếu thang điểm và kỳ tính theo đúng cấu hình thực tế.
  Không suy ra đủ điều kiện toàn bộ hoặc trúng tuyển chỉ từ GPA.
- Công cụ ước tính dùng bộ tính điểm hiện có; thiếu đầu vào thì điểm là `null`,
  không coi thiếu thông tin là không đạt. Các cấu hình chuyên biệt GPA/tín chỉ/
  rèn luyện nghề nghiệp chưa được công cụ này tính tự động được đánh dấu chưa tính.
- Câu trả lời về tuyển sinh không dùng cache Q&A tĩnh để tránh tái sử dụng tiêu chí cũ.

## Kiểm thử

Đã thêm `ai-vector-cache.spec.ts` và `ai-admission-advice.spec.ts`.
Chưa chạy test, lint, typecheck hoặc build theo hướng dẫn PROJECT_MAP của dự án.
Chưa xác minh với Redis/model/API hoặc dữ liệu production thực tế.

## Bổ sung hiệu năng và kiến thức nghiệp vụ

- Vector truy vấn được giữ tối đa 60 giây trong RAM, tối đa 128 mục, gộp các
  yêu cầu embedding đồng thời giống nhau. Không lưu câu hỏi cá nhân vào Redis.
- Khi hỏi tiêu chí tại trang đợt, tránh gọi thêm công cụ lấy lại dữ liệu trang đó;
  câu hỏi thuần tiêu chí bỏ bước tra cứu hướng dẫn điều hướng.
- Có thể nhận diện tên đợt xuất hiện trong câu hỏi/ngữ cảnh gần nhất nếu khớp duy nhất
  một đợt thuộc phạm vi sinh viên; nhiều tên cùng xuất hiện vẫn yêu cầu xác định.
- Bổ sung tài liệu `08-sinh-vien-tu-van-tieu-chi-chuyen-sau.md` với các tình huống
  GPA, ngoại ngữ, minh chứng, trọng số, nộp lại hồ sơ và phân biệt các loại đợt.
- Đây là thay đổi nhằm giảm số lời gọi và cải thiện dữ liệu đầu vào. Chưa benchmark
  độ trễ hoặc đo tỷ lệ trả lời đúng; không có cam kết phần trăm cải thiện.
