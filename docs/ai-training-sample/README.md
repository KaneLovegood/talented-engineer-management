# Bộ tài liệu & Dữ liệu mẫu huấn luyện Trợ lý AI KSTN

Thư mục này cung cấp **tài liệu kiến thức mẫu (Knowledge Base)** và **tập dữ liệu hội thoại mẫu (`JSONL`)** được thiết kế riêng cho **Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM (IUH)**.

---

## 1. Có tự "training" các model miễn phí với tài liệu riêng được không?

Câu trả lời phụ thuộc vào cách bạn tùy biến model:

### Cách A: RAG / Nạp tài liệu vào Knowledge Base + Tool Calling (Khuyên dùng, Miễn phí 100%)
- **Áp dụng cho:** Tất cả các provider miễn phí đang tích hợp sẵn (`Gemini Free`, `Groq Free`, `OpenRouter :free`, `Ollama Local` và `Trợ lý tra cứu nội bộ`).
- **Cách hoạt động:** Bạn **không cần huấn luyện lại trọng số (fine-tune)** model. Thay vào đó, toàn bộ quy trình, quy định, câu hỏi thường gặp được đặt dưới dạng tài liệu Markdown trong `knowledge-base/` (hoặc trong mục **Cấu hình hệ thống → Tài liệu hướng dẫn** trên giao diện quản trị). Khi người dùng hỏi, AI Agent sẽ tự động gọi công cụ tìm kiếm (`search_knowledge_base`) kết hợp công cụ đọc dữ liệu thật (`get_student_status`, `get_staff_workspace_overview`) để trả lời chính xác.
- **Ưu điểm:**
  - Miễn phí hoàn toàn, chạy ngay lập tức.
  - Cập nhật quy chế/hạn nộp/biểu mẫu mới chỉ mất vài giây sửa file `.md`, không lo model trả lời sai quy định cũ (hallucination).
  - Tự động tách biệt ngữ cảnh giữa **Sinh viên** và **Giảng viên / Cán bộ**.

### Cách B: Fine-tune (Huấn luyện trọng số LoRA / QLoRA) cho model mã nguồn mở miễn phí
- **Áp dụng cho:** Các model mã nguồn mở chạy trên **Ollama** (như `qwen2.5:7b`, `llama3.2:3b`, `gemma3:4b`) bằng công cụ miễn phí như **Unsloth** hoặc **Hugging Face PEFT / TRL** trên **Google Colab Free (GPU T4)**.
- **Lưu ý với Cloud Free API (`Groq`, `OpenRouter :free`, `Gemini API Free`):**
  - `Groq` và `OpenRouter :free` chỉ cho phép gọi model dựng sẵn, **không hỗ trợ upload/host model tự fine-tune miễn phí**.
  - Vì vậy, nếu muốn tự fine-tune model riêng miễn phí, quy trình chuẩn là:
    1. Dùng tập `training-dataset-kstn.jsonl` trong thư mục này để fine-tune QLoRA trên Google Colab Free (ví dụ model `Qwen/Qwen2.5-7B-Instruct`).
    2. Xuất model ra định dạng `GGUF`.
    3. Nạp vào **Ollama** bằng `Modelfile` (`ollama create kstn-assistant -f Modelfile`).
    4. Trỏ backend của ứng dụng tới Ollama qua `.env`:
       ```env
       AI_PROVIDER=ollama
       OLLAMA_BASE_URL=http://localhost:11434
       OLLAMA_MODEL=kstn-assistant
       ```
- **Khuyến nghị thực tế:** Kể cả khi dùng model tự fine-tune trên Ollama, bạn vẫn nên **kết hợp với RAG (`knowledge-base/`) + Tool Calling** để AI luôn đọc được ngày hạn nộp hồ sơ, trạng thái duyệt và số liệu thật từ MongoDB.

---

## 2. Cấu trúc bộ tài liệu mẫu

```text
docs/ai-training-sample/
├── README.md                                  # Hướng dẫn sử dụng (file này)
├── training-dataset-kstn.jsonl                # Tập mẫu Q&A chuẩn ChatML / OpenAI JSONL (dùng cho Fine-tune / Đánh giá)
└── knowledge-base/                            # Tài liệu nguồn cho RAG / Tool tra cứu
    ├── 01-sinh-vien-quy-trinh-ho-so.md        # Cẩm nang Sinh viên KSTN
    ├── 02-giang-vien-can-bo-nghiep-vu.md      # Cẩm nang Giảng viên, Điều phối viên & Hội đồng
    └── 03-faq-tinh-huong-thuong-gap.md        # Câu hỏi thường gặp (FAQ) theo tình huống thực tế
```

## 3. Cách mở rộng thêm tài liệu của riêng bạn

1. Thêm hoặc chỉnh sửa các file `.md` trong `docs/ai-training-sample/knowledge-base/`, chia mục rõ ràng bằng tiêu đề `##` và `###`.
2. Nếu triển khai thư mục riêng ngoài repo, cấu hình biến môi trường trong `backend/.env`:
   ```env
   AI_KNOWLEDGE_DIR=/duong-dan/toi/thu-muc-tai-lieu-md
   ```
3. Với quản trị viên, có thể sửa trực tiếp trường **Hướng dẫn Sinh viên** / **Hướng dẫn Cán bộ** tại menu **Cấu hình hệ thống → Thông tin hệ thống → Tài liệu hướng dẫn** (`/dashboard/system-config`).
