# Bộ tài liệu & Dữ liệu huấn luyện Trợ lý ảo KSTN (Full Coverage)

Thư mục này chứa **bộ tài liệu tri thức toàn hệ thống (7 chuyên đề)** và **tập dữ liệu hội thoại huấn luyện (`JSONL`, 55 mẫu Q&A chuẩn)** được biên soạn sát 100% với giao diện và nghiệp vụ thực tế của **Hệ thống Quản lý Kỹ sư Tài năng (KSTN) — Trường Đại học Công nghiệp TP.HCM (IUH)**.

---

## 1. Cách sử dụng bộ tài liệu huấn luyện

### Cách A: Tra cứu tri thức động (RAG / Grounded Knowledge — Miễn phí 100%, áp dụng ngay)
- **Áp dụng cho:** Tất cả provider đã tích hợp (`Ollama Local`, `Gemini`, `Groq`, `OpenRouter` và `Trợ lý tra cứu nội bộ KSTN`).
- **Cách hoạt động:** Toàn bộ 7 file Markdown được đặt trong `backend/knowledge-base/` (tự động đóng gói vào Docker image production) và đồng bộ với `docs/ai-training-sample/knowledge-base/`. Ngoài ra, Quản trị viên có thể bổ sung/chỉnh sửa trực tiếp trên giao diện **CẤU HÌNH HỆ THỐNG → Cấu hình trợ lý ảo → Kho tài liệu tri thức động** và **Thông tin hệ thống → Tab Tài liệu hướng dẫn**.
- **An toàn & phân tách vai trò:** Tài liệu được gắn phạm vi đối tượng (`STUDENT`, `STAFF`, `BOTH`) theo tên tệp và tiêu đề nhóm; sinh viên không bao giờ truy xuất được tài liệu nội bộ dành riêng cho cán bộ/quản trị viên.

### Cách B: Fine-tune (Huấn luyện trọng số LoRA / QLoRA) cho model mã nguồn mở trên Ollama
- Dùng tệp `training-dataset-kstn.jsonl` (55 mẫu Q&A phủ toàn bộ phân hệ, câu hỏi bước Spotlight Tour, FAQ, khóa phạm vi Khoa/Ngành/Chương trình và chống prompt injection) với **Unsloth** hoặc **Hugging Face PEFT/TRL** trên Google Colab Free (GPU T4) cho các model như `qwen2.5:3b` / `qwen2.5:7b`.
- Xuất ra định dạng `GGUF`, nạp vào Ollama bằng `Modelfile`, và cấu hình `AI_PROVIDER=ollama`, `OLLAMA_MODEL=kstn-assistant`.

---

## 2. Cấu trúc bộ tài liệu

```text
docs/ai-training-sample/
├── README.md                                              # Hướng dẫn sử dụng (file này)
├── training-dataset-kstn.jsonl                            # 55 mẫu hội thoại Q&A huấn luyện toàn hệ thống
└── knowledge-base/                                        # 7 chuyên đề tri thức (đồng bộ với backend/knowledge-base/)
    ├── 01-sinh-vien-quy-trinh-ho-so.md                    # Cổng SV, đăng ký OTP, kho 20 thành tích, nộp & bổ sung hồ sơ, lớp KSTN
    ├── 02-giang-vien-can-bo-nghiep-vu.md                  # 8 vai trò, Start Hub, chương trình & xếp lớp, đợt xét duyệt, chấm duyệt, phê duyệt 4 bước
    ├── 03-faq-tinh-huong-thuong-gap.md                    # Câu hỏi thường gặp thực tế (Sinh viên & Giảng viên/Cán bộ)
    ├── 04-tro-ly-ao-quyen-va-pham-vi.md                   # Trợ lý ảo, Spotlight Tour, giới hạn chỉ đọc, khóa phạm vi & bảo mật
    ├── 05-can-bo-tieu-chi-thu-vien-mau-to-chuc.md         # Tiêu chí đánh giá (3 công thức tính điểm, phiên bản), Thư viện mẫu, Khoa & Ngành
    ├── 06-can-bo-quan-tri-cau-hinh-seo-tro-ly-ao.md       # Tài khoản, Cấu hình vai trò, 4 tab Thông tin hệ thống, SEO, Cấu hình Trợ lý ảo
    └── 07-tien-ich-ca-nhan-chat-thong-bao-giao-dien.md    # Companion Panel (Lịch, Ghi chú, Nhiệm vụ, Chat 1-1), Thông báo, Trang cá nhân, Giao diện
```

## 3. Lưu ý khi mở rộng tài liệu

1. Khi bổ sung/sửa file `.md`, cập nhật đồng bộ cả `backend/knowledge-base/` và `docs/ai-training-sample/knowledge-base/`, chia mục rõ bằng `##` và `###` với tiêu đề giàu từ khóa tiếng Việt tự nhiên.
2. Đặt tiền tố tên file có `sinh-vien` cho tài liệu chỉ dành cho sinh viên, và `giang-vien` hoặc `can-bo` cho tài liệu chỉ dành cho giảng viên/cán bộ/quản trị.
3. Có thể chỉ định thư mục ngoài qua biến môi trường `AI_KNOWLEDGE_DIR=/duong-dan/thu-muc-md`.
