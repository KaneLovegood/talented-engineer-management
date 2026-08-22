"""Isolation test script for Vietnamese diacritics & configuration benchmarking."""

import os
import sys
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

# Set UTF-8 encoding for standard output
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

WORKER_ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(WORKER_ROOT))

from benchmark.metrics import calculate_cer, calculate_wer


def create_vietnamese_test_image() -> tuple[Path, str]:
    """Generate a clean synthetic test document image with full Vietnamese diacritics."""
    test_lines = [
        "KẾT QUẢ TRA CỨU THÔNG TIN SINH VIÊN",
        "Họ và tên: Trịnh Quang Toàn Hảo",
        "Lớp: KSTN-CNTT-K66",
        "Điện thoại: 0347079047",
        "Chức vụ: Đoàn viên",
        "Ngày vào Đoàn: 01-01-1970",
        "Khoa/viện: Khoa Công nghệ Thông tin",
        "Trạng thái: Đã nộp sổ",
        "Điểm TBC tích lũy: 7.5, Xếp loại: Khá",
    ]
    ground_truth = "\n".join(test_lines)

    width, height = 900, 600
    img = Image.new("RGB", (width, height), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)

    font_path = "C:/Windows/Fonts/arial.ttf"
    if not os.path.exists(font_path):
        font_path = "C:/Windows/Fonts/segoeui.ttf"
    if not os.path.exists(font_path):
        font_path = "C:/Windows/Fonts/times.ttf"

    font = ImageFont.truetype(font_path, 26)

    y = 50
    for line in test_lines:
        draw.text((60, y), line, fill=(0, 0, 0), font=font)
        y += 50

    output_path = WORKER_ROOT / "test_vietnamese_sample.png"
    img.save(str(output_path))
    return output_path, ground_truth


def run_isolation_tests():
    sample_path, ground_truth = create_vietnamese_test_image()
    print("===============================================================")
    print(" GIAI DOAN KIEM THU CO LAP NGUYEN NHAN MAT DAU TIENG VIET")
    print("===============================================================")
    print(f"Sample image created at: {sample_path}")

    from paddleocr import PaddleOCR

    results = {}

    # -------------------------------------------------------------
    # Test 1: Baseline config (PP-OCRv6_small_det + PP-OCRv6_small_rec - DEFAULT CODE)
    # -------------------------------------------------------------
    print("\n--- Test 1: PP-OCRv6_small_rec (Default small, NO lang=vi) ---")
    try:
        ocr_small_default = PaddleOCR(
            text_detection_model_name="PP-OCRv6_small_det",
            text_recognition_model_name="PP-OCRv6_small_rec",
            device="cpu",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
            enable_mkldnn=False,
        )
        res_small = ocr_small_default.predict(str(sample_path))
        pred_texts = []
        for p in res_small:
            data = p.json() if hasattr(p, "json") else p
            if isinstance(data, dict) and "res" in data:
                data = data["res"]
            if isinstance(data, dict):
                pred_texts.extend(data.get("rec_texts", []))
        text_small = "\n".join(pred_texts)
        cer_small = calculate_cer(ground_truth, text_small)
        wer_small = calculate_wer(ground_truth, text_small)
        results["small_default"] = {"text": text_small, "cer": cer_small, "wer": wer_small}
        print(f"CER: {cer_small:.2%}, WER: {wer_small:.2%}")
        print("Output:\n", text_small)
    except Exception as e:
        print(f"Error in Test 1: {e}")

    # -------------------------------------------------------------
    # Test 2: PaddleOCR(lang='vi')
    # -------------------------------------------------------------
    print("\n--- Test 2: PaddleOCR(lang='vi') ---")
    try:
        ocr_vi = PaddleOCR(
            lang="vi",
            device="cpu",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
            enable_mkldnn=False,
        )
        res_vi = ocr_vi.predict(str(sample_path))
        pred_texts_vi = []
        for p in res_vi:
            data = p.json() if hasattr(p, "json") else p
            if isinstance(data, dict) and "res" in data:
                data = data["res"]
            if isinstance(data, dict):
                pred_texts_vi.extend(data.get("rec_texts", []))
        text_vi = "\n".join(pred_texts_vi)
        cer_vi = calculate_cer(ground_truth, text_vi)
        wer_vi = calculate_wer(ground_truth, text_vi)
        results["lang_vi"] = {"text": text_vi, "cer": cer_vi, "wer": wer_vi}
        print(f"CER: {cer_vi:.2%}, WER: {wer_vi:.2%}")
        print("Output:\n", text_vi)
    except Exception as e:
        print(f"Error in Test 2: {e}")

    return results


if __name__ == "__main__":
    run_isolation_tests()
