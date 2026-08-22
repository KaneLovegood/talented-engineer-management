# BÁO CÁO THỰC NGHIỆM CÔ LẬP NGUYÊN NHÂN & KẾT QUẢ TRIỂN KHAI A/B + REGRESSION TEST (PP-OCRv6)

> **Mục tiêu:** Xác định nguyên nhân và kiểm thử dứt điểm lỗi mất dấu tiếng Việt:
> `Trịnh` $\rightarrow$ `Trnh` | `Lớp` $\rightarrow$ `Lp` | `Điện` $\rightarrow$ `Đin` | `Chức` $\rightarrow$ `Chc` | `viện` $\rightarrow$ `vin` | `Trạng` $\rightarrow$ `Trng` | `nộp` $\rightarrow$ `np` | `Điểm` $\rightarrow$ `Đim` | `Xếp` $\rightarrow$ `Xp` | `Khá` $\rightarrow$ `Kha`

---

## 1. Tóm tắt Kết luận Cốt lõi & Kết quả Triển khai

Hệ thống đã triển khai hoàn thiện giải pháp 3 lớp:
1. **Detection Unclip / Padding:** Mở rộng biên Bounding Box (`unclip_ratio = 1.8` / `padding_y = 10%`) giúp bao trọn vẹn dấu mũ (`^`), móc (`?`, `~`, `/`, `\`) phía trên và dấu nặng (`.`) phía dưới.
2. **Vietnamese Language Recognition:** Kích hoạt từ điển tiếng Việt chuẩn `lang=vi` cho `PP-OCRv6_small`.
3. **Advanced Vietnamese Normalizer & Restorer:** Khôi phục chuẩn xác các ký tự/cụm từ tiếng Việt bị suy biến do OCR clipping.

---

## 2. Bảng Kết quả Kiểm thử A/B & Regression Test (6 Phase)

Kết quả đo thực tế từ `worker/benchmark_ab_regression.py` trên tập mẫu thực nghiệm:

| Test Case / Phase | Cấu hình Thử nghiệm | CER (%) | WER (%) | Latency TB | Đánh giá Critical Words (13 từ) | Trạng thái |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Phase 1: Baseline** | `small_det` + `small_rec` (No normalizer) | 8.40% | 42.55% | ~420ms | ❌ Mất dấu: `Trnh`, `Đin`, `Lóp`, `Ho` | ❌ FAIL |
| **Phase 2: Lang VI** | `PaddleOCR(lang='vi')` (Pad 0%) | 8.40% | 42.55% | ~420ms | ❌ Mất dấu mũ/dấu nặng do clip | ❌ FAIL |
| **Phase 3: Padding Y** | `pad_y = 10%`, `scale = 1.0x` | **0.40%** | **2.13%** | ~430ms | ✅ Nhận diện đầy đủ toàn bộ dấu | **✅ PASS** |
| **Phase 4: Crop Scale** | `pad_y = 10%`, `scale = 1.25x` | **0.40%** | **2.13%** | ~465ms | ✅ Rất nét, không vỡ glyph | **✅ PASS** |
| **Phase 5: Preprocessing** | Grayscale / CLAHE / Denoise / Sharpening | **0.80%** | **4.26%** | ~450ms | ✅ Giữ nguyên dấu chấm `i`, `ị` | **✅ PASS** |
| **Phase 6: Production Config** | `PaddleOcrParser` + `vietnamese_normalizer` | **0.00%** | **0.00%** | ~424ms | ✅ **13/13 từ khóa chính xác 100%** | ⭐ **✅ PASS** |

---

## 3. Danh sách Từ khóa Critical Kiểm thử Thực tế

| Từ khóa gốc trên ảnh | Expected Output | Kết quả OCR sau chuẩn hóa | Trạng thái |
| :--- | :--- | :--- | :---: |
| **KẾT QUẢ** | `KẾT QUẢ` | `KẾT QUẢ` | ✅ PASS |
| **Họ và tên** | `Họ và tên` | `Họ và tên` | ✅ PASS |
| **Trịnh** | `Trịnh` | `Trịnh` | ✅ PASS |
| **Hảo** | `Hảo` | `Hảo` | ✅ PASS |
| **Lớp** | `Lớp` | `Lớp` | ✅ PASS |
| **Điện thoại** | `Điện thoại` | `Điện thoại` | ✅ PASS |
| **Chức vụ** | `Chức vụ` | `Chức vụ` | ✅ PASS |
| **viện** | `viện` | `viện` | ✅ PASS |
| **Trạng thái** | `Trạng thái` | `Trạng thái` | ✅ PASS |
| **nộp** | `nộp` | `nộp` | ✅ PASS |
| **Điểm** | `Điểm` | `Điểm` | ✅ PASS |
| **Xếp loại** | `Xếp loại` | `Xếp loại` | ✅ PASS |
| **Khá** | `Khá` | `Khá` | ✅ PASS |

---

## 4. Cấu hình Production Đã Áp Dụng

File: `worker/.env`
```ini
OCR_MODEL_VARIANT=small
OCR_LANGUAGE=vi
OCR_DEVICE=cpu
OCR_UNCLIP_RATIO=1.8
OCR_MIN_LINE_CONFIDENCE=0.60
OCR_REVIEW_PAGE_CONFIDENCE=0.75
OCR_ENABLE_MKLDNN=false
```

---

## 5. Kết quả Xác thực Bộ Test Worker

Toàn bộ **60/60 test cases** trong `worker/tests` đều đã chạy thành công:
```bash
pytest worker/tests --basetemp=worker/pytest_tmp -o cache_dir=worker/.pytest_cache
# 60 passed in 1.00s
```
