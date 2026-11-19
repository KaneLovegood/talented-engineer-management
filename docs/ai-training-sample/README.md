# Bộ tài liệu & Dữ liệu mẫu huấn luyện Trợ lý ảo KSTN

Thư mục này cung cấp **tài liệu kiến thức mẫu** và **tập dữ liệu hội thoại mẫu (`JSONL`)** được thiết kế riêng cho **Trợ lý ảo của Hệ thống Quản lý Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM (IUH)** theo văn phong tiếng Việt tự nhiên, không chèn thuật ngữ lập trình vào câu trả lời cho người dùng.

---

## 1. Có tự huấn luyện các model miễn phí với tài liệu riêng được không?

Câu trả lời phụ thuộc vào cách bạn tùy biến model:

### Cách A: Nạp tài liệu kiến thức + Công cụ tra cứu dữ liệu (Khuyên dùng, Miễn phí 100%)
- **Áp dụng cho:** Tất cả các nguồn hỗ trợ đã tích hợp (`Ollama Local`, `Gemini`, `Groq`, `OpenRouter` và `Trợ lý ảo nội bộ KSTN`).
- **Cách hoạt động:** Bạn **không cần huấn luyện lại trọng số** model. Toàn bộ quy trình, quy định, quy tắc phân quyền/phạm vi và câu hỏi thường gặp được đặt dưới dạng tài liệu Markdown trong `knowledge-base/` (đồng thời có bản đóng gói sẵn trong `backend/knowledge-base/` khi build Docker). Khi người dùng hỏi, hệ thống kiểm tra bảo mật/phạm vi trước, sau đó mới tra cứu đúng tài liệu phù hợp với vai trò **Sinh viên** hoặc **Giảng viên / Cán bộ**.
- **Ưu điểm:**
  - Cập nhật quy chế/hạn nộp/biểu mẫu mới chỉ mất vài giây sửa file `.md`, không lo model trả lời sai quy định cũ.
  - Luôn khóa chặt phạm vi **Khoa / Ngành / Chương trình**, chặn yêu cầu vượt quyền, chặn sửa dữ liệu và lọc chống prompt injection ở tầng code.

### Cách B: Fine-tune (Huấn luyện trọng số LoRA / QLoRA) cho model mã nguồn mở miễn phí
- **Áp dụng cho:** Các model mã nguồn mở chạy trên **Ollama** (như `qwen2.5:3b`, `qwen2.5:7b`) bằng công cụ miễn phí như **Unsloth** hoặc **Hugging Face PEFT / TRL** trên **Google Colab Free (GPU T4)**.
- **Quy trình thực hiện:**
  1. Dùng tập `training-dataset-kstn.jsonl` (23 mẫu Q&A tiếng Việt chuẩn, bao gồm cả nhận diện bản thân Trợ lý ảo, khóa phạm vi Khoa/Ngành/Chương trình, từ chối can thiệp quyền/sửa dữ liệu và chống prompt injection) để fine-tune QLoRA.
  2. Xuất model ra định dạng `GGUF`.
  3. Nạp vào **Ollama** bằng `Modelfile` (`ollama create kstn-assistant -f Modelfile`).
  4. Cấu hình biến môi trường cho backend trỏ tới Ollama (`AI_PROVIDER=ollama`, `OLLAMA_MODEL=kstn-assistant`).
- **Khuyến nghị thực tế:** Kể cả khi dùng model tự fine-tune trên Ollama, vẫn giữ nguyên lớp bảo mật code (`ai-security-guard.ts`) + tra cứu dữ liệu thực tế từ hệ thống để đảm bảo an toàn tuyệt đối.

---

## 2. Cấu trúc bộ tài liệu mẫu

```text
docs/ai-training-sample/
├── README.md                                        # Hướng dẫn sử dụng (file này)
├── training-dataset-kstn.jsonl                      # 23 mẫu hội thoại Q&A tiếng Việt chuẩn
└── knowledge-base/                                  # Tài liệu nguồn cho hệ thống tra cứu
    ├── 01-sinh-vien-quy-trinh-ho-so.md              # Cẩm nang Sinh viên KSTN
    ├── 02-giang-vien-can-bo-nghiep-vu.md            # Cẩm nang Giảng viên, Điều phối viên & Hội đồng
    ├── 03-faq-tinh-huong-thuong-gap.md              # Câu hỏi thường gặp theo tình huống thực tế
    └── 04-tro-ly-ao-quyen-va-pham-vi.md             # Giới thiệu Trợ lý ảo, giới hạn chỉ đọc & phạm vi Khoa/Ngành
```

## 3. Cách mở rộng thêm tài liệu của riêng bạn

1. Chỉnh sửa hoặc bổ sung file `.md` trong `docs/ai-training-sample/knowledge-base/` và copy đồng bộ sang `backend/knowledge-base/` (để ảnh Docker production tự đóng gói theo), viết bằng tiếng Việt tự nhiên cho người dùng cuối, chia mục bằng tiêu đề `##` và `###`.
2. Nếu triển khai thư mục riêng ngoài repo, cấu hình biến môi trường:
   ```env
   AI_KNOWLEDGE_DIR=/duong-dan/toi/thu-muc-tai-lieu-md
   ```
3. Với quản trị viên, có thể sửa trực tiếp phần hướng dẫn tại menu **Cấu hình hệ thống → Thông tin hệ thống → Tab Tài liệu hướng dẫn**.
