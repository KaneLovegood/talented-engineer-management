# MongoDB RAG và luồng trả lời

Collection mới duy nhất: **`ai_rag_chunks`**. Mỗi document gồm nội dung đoạn,
nguồn, tiêu đề, audience, vector, dimensions, embeddingModel, provider,
embeddingKey và timestamps. `_id` là hash nội dung + nguồn + audience + cấu hình
embedding; upsert theo `_id` cho phép import lặp lại mà không sinh bản sao.

## Nạp dữ liệu

1. Đọc tài liệu Markdown đóng gói trong `backend/knowledge-base` và tài liệu
   quản trị đang bật trong system config. Tài liệu được lọc theo audience khi truy vấn.
2. Tìm vector hiện có trong MongoDB theo identity của phiên bản nội dung hiện tại.
3. Với đoạn chưa có, đọc vector từ Redis cũ; nếu thiếu mới gọi embedding API.
4. Ghi cả nội dung và vector vào cùng collection; xử lý từng batch tối đa 32 đoạn.
5. Khi toàn bộ corpus sẵn sàng, nạp vector vào RAM của backend. Không còn giới hạn
   120 đoạn như trước. Import chạy nền khi khởi động, không cần lệnh migration riêng.

Tài liệu bị tắt/xóa không có trong corpus hiện hành nên không được trả về dù bản
ghi phiên bản cũ vẫn được giữ trong collection. Không dùng collection này để lưu
hồ sơ cá nhân, mật khẩu, API key hay lịch sử chat. Không tự lấy toàn bộ document
MongoDB làm corpus: nguồn đang bật trong hệ thống mới quyết định tập được tìm kiếm.

## Luồng trả lời

```mermaid
flowchart LR
  Q[Câu hỏi + lịch sử gần nhất] --> P[Nhận diện ý định]
  P --> R[BM25 + vector trên RAM theo audience]
  P --> D[Tra cứu dữ liệu đợt/hồ sơ theo quyền]
  R --> C[Ghép ngữ cảnh có nguồn]
  D --> C
  C --> L[Model trả lời dạng stream]
  M[(ai_rag_chunks)] -->|Nạp khi warmup| R
```

Vector truy vấn được giữ trong RAM tối đa 60 giây và gộp yêu cầu trùng đang chạy.
Redis vẫn dùng cho cache Q&A/tri thức và hỗ trợ chuyển tiếp vector cũ. MongoDB là
nơi lưu vector bền vững; mỗi câu hỏi không cần đọc lại toàn bộ collection.
Tiêu chí từng đợt, quyền người dùng và trạng thái hồ sơ luôn lấy từ dịch vụ nghiệp vụ.
Câu hỏi tuyển sinh không dùng cache câu trả lời tĩnh. Khi thiếu thông tin thì hỏi rõ,
không suy ra trúng tuyển chỉ từ GPA.

Đây là thiết kế giảm lời gọi API/DB trên đường trả lời, chưa phải cam kết độ trễ tối ưu
tuyệt đối. Khi corpus lớn hơn mức RAM đáp ứng, cần benchmark và cân nhắc chỉ mục vector
chuyên dụng; bản này chạy trên MongoDB 8 hiện có, không yêu cầu Atlas Search.

## Production

Nhánh `feat/ai-mongodb-rag` chạy CI backend/frontend. Sau khi đạt kiểm tra, merge vào
main kích hoạt build image và deploy blue/green hiện có. Workflow mobile đã được gỡ.
Production sao lưu database trước deploy; chỉ chuyển traffic khi HTTP health đạt,
log báo import corpus hoàn tất và probe chỉ đọc xác nhận collection có vector.
Nếu import chưa sẵn sàng sau khoảng 3 phút, rollout dừng và giữ slot cũ.

Probe thủ công trong container: `node dist/ai-assistant/rag-status.cli.js`.
Probe chỉ in tên collection và số document có vector, không in dữ liệu hoặc credentials.
Rollback không xóa collection; phiên bản cũ của ứng dụng không bị thay đổi schema hiện có.
