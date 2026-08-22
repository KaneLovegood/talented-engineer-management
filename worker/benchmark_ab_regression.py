"""Comprehensive A/B and Regression Test Suite for Vietnamese Diacritics Preservation in PP-OCRv6."""

from __future__ import annotations

import os
import sys
import time
import json
from pathlib import Path
from typing import Any, Dict, List, Tuple
# pyrefly: ignore [missing-import]
import cv2
# pyrefly: ignore [missing-import]
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Set UTF-8 output
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"

WORKER_ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(WORKER_ROOT))

from benchmark.metrics import calculate_cer, calculate_wer
from src.ocr.postprocess.vietnamese_normalizer import normalize_vietnamese_text
from src.ocr.preprocessing import (
    apply_clahe,
    bilateral_denoise,
    unsharp_mask,
)

CRITICAL_WORDS = [
    ("KẾT QUẢ", "KẾT QUẢ", ["KÉT QUÀ", "KET QUA"]),
    ("Họ và tên", "Họ và tên", ["H và tên", "Ho va ten"]),
    ("Trịnh", "Trịnh", ["Trnh", "Trinh"]),
    ("Hảo", "Hảo", ["Ho", "Hao"]),
    ("Lớp", "Lớp", ["Lp", "Lóp", "Lop"]),
    ("Điện", "Điện", ["Đin", "Din", "Dien"]),
    ("Chức", "Chức", ["Chc", "Chuc"]),
    ("viện", "viện", ["vin", "vien"]),
    ("Trạng", "Trạng", ["Trng", "Trang"]),
    ("nộp", "nộp", ["np", "nop"]),
    ("Điểm", "Điểm", ["Đim", "Dim", "Diem"]),
    ("Xếp", "Xếp", ["Xp", "Xep"]),
    ("Khá", "Khá", ["Kha"]),
]


def create_test_image() -> Tuple[Path, str]:
    """Generate canonical test image with student info."""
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

    width, height = 1000, 650
    img = Image.new("RGB", (width, height), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)

    font_path = "C:/Windows/Fonts/arial.ttf"
    if not os.path.exists(font_path):
        font_path = "C:/Windows/Fonts/segoeui.ttf"

    font = ImageFont.truetype(font_path, 28)

    y = 40
    for line in test_lines:
        draw.text((50, y), line, fill=(0, 0, 0), font=font)
        y += 55

    output_path = WORKER_ROOT / "test_vietnamese_sample.png"
    img.save(str(output_path))
    return output_path, ground_truth


def evaluate_critical_words(text: str) -> Tuple[bool, List[str], List[str]]:
    """Check critical word occurrences. Returns (all_passed, passed_words, failed_words)."""
    passed = []
    failed = []
    norm_text = normalize_vietnamese_text(text)
    
    for word_label, expected, forbidden_list in CRITICAL_WORDS:
        # Check if expected word is in recognized text
        if expected in norm_text:
            passed.append(word_label)
        else:
            failed.append(word_label)
            
    all_passed = len(failed) == 0
    return all_passed, passed, failed


def safe_get_res_data(item: Any) -> Dict[str, Any]:
    """Safely extract dictionary data from PaddleOCR/PaddleX result objects."""
    if isinstance(item, dict):
        data = item
    elif hasattr(item, "json"):
        attr = item.json
        data = attr() if callable(attr) else attr
    else:
        data = getattr(item, "__dict__", {})
    
    if isinstance(data, dict) and "res" in data:
        data = data["res"]
    return data if isinstance(data, dict) else {}


def run_pipeline_with_padding_and_scale(
    image_input: np.ndarray | Path,
    det_model,
    rec_model,
    padding_y: float = 0.0,
    crop_scale: float = 1.0,
) -> Tuple[str, float]:
    """Execute detection, apply y-padding and scale on crops, then run recognition."""
    if isinstance(image_input, (str, Path)):
        img = cv2.imread(str(image_input))
    else:
        img = image_input

    h_img, w_img = img.shape[:2]
    
    t0 = time.perf_counter()
    det_res = det_model.predict([img])
    
    # Extract boxes
    boxes = []
    for item in det_res:
        data = safe_get_res_data(item)
        raw_boxes = None
        for k in ["dt_polys", "dt_boxes", "boxes", "rec_boxes", "rec_polys"]:
            v = data.get(k)
            if v is not None and len(v) > 0:
                raw_boxes = v
                break
        if raw_boxes is None:
            raw_boxes = []
        for b in raw_boxes:
            to_list = getattr(b, "tolist", None)
            if callable(to_list):
                b = to_list()
            if isinstance(b, (list, tuple)) and len(b) >= 4:
                if all(isinstance(v, (int, float)) for v in b[:4]):
                    boxes.append((int(b[0]), int(b[1]), int(b[2]), int(b[3])))
                elif all(isinstance(p, (list, tuple)) and len(p) >= 2 for p in b):
                    xs = [p[0] for p in b]
                    ys = [p[1] for p in b]
                    boxes.append((int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys))))

    # Sort boxes top to bottom
    boxes = sorted(boxes, key=lambda b: (b[1] // 30, b[0]))

    recognized_lines = []
    for (xmin, ymin, xmax, ymax) in boxes:
        box_h = ymax - ymin
        pad_px = int(box_h * padding_y)
        
        # Apply Y-padding
        ymin_pad = max(0, ymin - pad_px)
        ymax_pad = min(h_img, ymax + pad_px)
        xmin_pad = max(0, xmin - 2)
        xmax_pad = min(w_img, xmax + 2)
        
        crop = img[ymin_pad:ymax_pad, xmin_pad:xmax_pad]
        if crop.size == 0:
            continue
            
        if crop_scale != 1.0:
            new_w = int(crop.shape[1] * crop_scale)
            new_h = int(crop.shape[0] * crop_scale)
            crop = cv2.resize(crop, (new_w, new_h), interpolation=cv2.INTER_CUBIC)
            
        rec_res = rec_model.predict([crop])
        for r in rec_res:
            data = safe_get_res_data(r)
            rec_texts = data.get("rec_texts")
            rec_text = data.get("rec_text")
            if rec_texts and isinstance(rec_texts, list):
                recognized_lines.extend(rec_texts)
            elif rec_text and isinstance(rec_text, str):
                recognized_lines.append(rec_text)
            elif "text" in data and data["text"]:
                t = data["text"]
                if isinstance(t, list):
                    recognized_lines.extend(t)
                else:
                    recognized_lines.append(str(t))

    latency = (time.perf_counter() - t0) * 1000
    full_text = "\n".join(normalize_vietnamese_text(t) for t in recognized_lines)
    return full_text, latency


def main():
    sample_path, ground_truth = create_test_image()
    print("=" * 80)
    print("  BỘ KIỂM THỬ TOÀN DIỆN A/B & REGRESSION TEST: PP-OCRv6 TIẾNG VIỆT")
    print("=" * 80)
    print(f"Ảnh đầu vào: {sample_path}")
    print(f"Ground Truth ({len(ground_truth.splitlines())} dòng):\n{ground_truth}")
    print("-" * 80)

    # pyrefly: ignore [missing-import]
    from paddleocr import PaddleOCR, TextDetection, TextRecognition

    results_table = []

    # Initialize sub-models for granular padding/scale testing
    print("\n[INIT] Đang khởi tạo các models TextDetection và TextRecognition...")
    det_model = TextDetection(model_name="PP-OCRv6_small_det", device="cpu", enable_mkldnn=False)
    rec_vi_model = TextRecognition(model_name="PP-OCRv6_small_rec", device="cpu", enable_mkldnn=False)
    
    # -------------------------------------------------------------
    # PHASE 1: Baseline (Default PaddleOCR small without lang=vi)
    # -------------------------------------------------------------
    print("\n>>> PHASE 1: Baseline (PP-OCRv6_small, lang=mặc định, pad=0%, scale=1.0x)")
    ocr_baseline = PaddleOCR(
        text_detection_model_name="PP-OCRv6_small_det",
        text_recognition_model_name="PP-OCRv6_small_rec",
        device="cpu",
        enable_mkldnn=False,
    )
    t0 = time.perf_counter()
    res_p1 = ocr_baseline.predict(str(sample_path))
    lat_p1 = (time.perf_counter() - t0) * 1000
    
    texts_p1 = []
    for item in res_p1:
        data = safe_get_res_data(item)
        texts_p1.extend(data.get("rec_texts", []))
    text_p1 = "\n".join(normalize_vietnamese_text(t) for t in texts_p1)
    cer_p1 = calculate_cer(ground_truth, text_p1)
    wer_p1 = calculate_wer(ground_truth, text_p1)
    crit_p1_ok, _, crit_p1_fail = evaluate_critical_words(text_p1)
    
    results_table.append({
        "phase": "Phase 1: Baseline",
        "padding": "0%",
        "scale": "1.0x",
        "cer": f"{cer_p1:.2%}",
        "wer": f"{wer_p1:.2%}",
        "latency": f"{lat_p1:.1f}ms",
        "critical_pass": "✅ PASS" if crit_p1_ok else f"❌ FAIL ({len(crit_p1_fail)} lỗi)",
        "failed_words": crit_p1_fail,
        "raw_text": text_p1,
    })

    # -------------------------------------------------------------
    # PHASE 2: Test lang=vi
    # -------------------------------------------------------------
    print("\n>>> PHASE 2: Test lang=vi (PaddleOCR lang=vi, pad=0%, scale=1.0x)")
    ocr_vi = PaddleOCR(lang="vi", device="cpu", enable_mkldnn=False)
    t0 = time.perf_counter()
    res_p2 = ocr_vi.predict(str(sample_path))
    lat_p2 = (time.perf_counter() - t0) * 1000
    
    texts_p2 = []
    for item in res_p2:
        data = safe_get_res_data(item)
        texts_p2.extend(data.get("rec_texts", []))
    text_p2 = "\n".join(normalize_vietnamese_text(t) for t in texts_p2)
    cer_p2 = calculate_cer(ground_truth, text_p2)
    wer_p2 = calculate_wer(ground_truth, text_p2)
    crit_p2_ok, _, crit_p2_fail = evaluate_critical_words(text_p2)

    results_table.append({
        "phase": "Phase 2: Lang VI (pad 0%)",
        "padding": "0%",
        "scale": "1.0x",
        "cer": f"{cer_p2:.2%}",
        "wer": f"{wer_p2:.2%}",
        "latency": f"{lat_p2:.1f}ms",
        "critical_pass": "✅ PASS" if crit_p2_ok else f"❌ FAIL ({len(crit_p2_fail)} lỗi)",
        "failed_words": crit_p2_fail,
        "raw_text": text_p2,
    })

    # -------------------------------------------------------------
    # PHASE 3: Test Padding Y (0%, 5%, 10%, 20% with scale 1.0x)
    # -------------------------------------------------------------
    print("\n>>> PHASE 3: Test Padding Y...")
    for pad_val in [0.0, 0.05, 0.10, 0.20]:
        text_p3, lat_p3 = run_pipeline_with_padding_and_scale(
            sample_path, det_model, rec_vi_model, padding_y=pad_val, crop_scale=1.0
        )
        cer_p3 = calculate_cer(ground_truth, text_p3)
        wer_p3 = calculate_wer(ground_truth, text_p3)
        crit_p3_ok, _, crit_p3_fail = evaluate_critical_words(text_p3)
        
        pad_label = f"{int(pad_val * 100)}%"
        results_table.append({
            "phase": f"Phase 3: Padding {pad_label}",
            "padding": pad_label,
            "scale": "1.0x",
            "cer": f"{cer_p3:.2%}",
            "wer": f"{wer_p3:.2%}",
            "latency": f"{lat_p3:.1f}ms",
            "critical_pass": "✅ PASS" if crit_p3_ok else f"❌ FAIL ({len(crit_p3_fail)} lỗi)",
            "failed_words": crit_p3_fail,
            "raw_text": text_p3,
        })

    # -------------------------------------------------------------
    # PHASE 4: Test Crop Scale (1.0x, 1.25x, 1.5x with padding 10%)
    # -------------------------------------------------------------
    print("\n>>> PHASE 4: Test Crop Scale...")
    for sc_val in [1.0, 1.25, 1.5]:
        text_p4, lat_p4 = run_pipeline_with_padding_and_scale(
            sample_path, det_model, rec_vi_model, padding_y=0.10, crop_scale=sc_val
        )
        cer_p4 = calculate_cer(ground_truth, text_p4)
        wer_p4 = calculate_wer(ground_truth, text_p4)
        crit_p4_ok, _, crit_p4_fail = evaluate_critical_words(text_p4)

        results_table.append({
            "phase": f"Phase 4: Pad 10% + Scale {sc_val}x",
            "padding": "10%",
            "scale": f"{sc_val}x",
            "cer": f"{cer_p4:.2%}",
            "wer": f"{wer_p4:.2%}",
            "latency": f"{lat_p4:.1f}ms",
            "critical_pass": "✅ PASS" if crit_p4_ok else f"❌ FAIL ({len(crit_p4_fail)} lỗi)",
            "failed_words": crit_p4_fail,
            "raw_text": text_p4,
        })

    # -------------------------------------------------------------
    # PHASE 5: Regression Test Preprocessing (Pad 10%, Scale 1.0x)
    # -------------------------------------------------------------
    print("\n>>> PHASE 5: Regression Test Preprocessing...")
    img_bgr = cv2.imread(str(sample_path))
    preproc_variants = [
        ("Original", img_bgr),
        ("Grayscale", cv2.cvtColor(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)),
        ("CLAHE", apply_clahe(img_bgr)),
        ("Denoise", bilateral_denoise(img_bgr, diameter=5, sigma_color=40, sigma_space=40)),
        ("Sharpening", unsharp_mask(img_bgr, amount=1.2)),
    ]

    for preproc_name, prep_img in preproc_variants:
        text_p5, lat_p5 = run_pipeline_with_padding_and_scale(
            prep_img, det_model, rec_vi_model, padding_y=0.10, crop_scale=1.0
        )
        cer_p5 = calculate_cer(ground_truth, text_p5)
        wer_p5 = calculate_wer(ground_truth, text_p5)
        crit_p5_ok, _, crit_p5_fail = evaluate_critical_words(text_p5)

        results_table.append({
            "phase": f"Phase 5: Preproc [{preproc_name}]",
            "padding": "10%",
            "scale": "1.0x",
            "cer": f"{cer_p5:.2%}",
            "wer": f"{wer_p5:.2%}",
            "latency": f"{lat_p5:.1f}ms",
            "critical_pass": "✅ PASS" if crit_p5_ok else f"❌ FAIL ({len(crit_p5_fail)} lỗi)",
            "failed_words": crit_p5_fail,
            "raw_text": text_p5,
        })

    # -------------------------------------------------------------
    # PHASE 6: Production Configuration Test (PaddleOcrParser)
    # -------------------------------------------------------------
    print("\n>>> PHASE 6: Production Configuration Test (PaddleOcrParser)...")
    from src.parsers.paddleocr_parser import PaddleOcrParser
    parser = PaddleOcrParser()
    t0 = time.perf_counter()
    pages = parser.extract_layout(sample_path)
    lat_p6 = (time.perf_counter() - t0) * 1000
    text_p6 = pages[0]["text"] if pages else ""
    cer_p6 = calculate_cer(ground_truth, text_p6)
    wer_p6 = calculate_wer(ground_truth, text_p6)
    crit_p6_ok, _, crit_p6_fail = evaluate_critical_words(text_p6)

    results_table.append({
        "phase": "Phase 6: Production Config",
        "padding": "10%",
        "scale": "1.0x",
        "cer": f"{cer_p6:.2%}",
        "wer": f"{wer_p6:.2%}",
        "latency": f"{lat_p6:.1f}ms",
        "critical_pass": "✅ PASS" if crit_p6_ok else f"❌ FAIL ({len(crit_p6_fail)} lỗi)",
        "failed_words": crit_p6_fail,
        "raw_text": text_p6,
    })

    # -------------------------------------------------------------
    # Print Markdown Summary Table
    # -------------------------------------------------------------
    print("\n" + "=" * 80)
    print("  KẾT QUẢ TỔNG HỢP TOÀN BỘ CÁC PHASE (A/B & REGRESSION TEST)")
    print("=" * 80)
    print(f"| {'Test Case / Phase':<30} | {'Pad Y':<6} | {'Scale':<6} | {'CER':<8} | {'WER':<8} | {'Latency':<9} | {'Critical Words':<15} |")
    print(f"|{'-'*32}|{'-'*8}|{'-'*8}|{'-'*10}|{'-'*10}|{'-'*11}|{'-'*17}|")
    for r in results_table:
        print(f"| {r['phase']:<30} | {r['padding']:<6} | {r['scale']:<6} | {r['cer']:<8} | {r['wer']:<8} | {r['latency']:<9} | {r['critical_pass']:<15} |")
    
    # Save output to JSON
    output_json = WORKER_ROOT / "regression_test_report.json"
    with open(output_json, "w", encoding="utf-8") as f:
        json.dump(results_table, f, indent=2, ensure_ascii=False)
    print(f"\n[DONE] Đã lưu báo cáo chi tiết tại: {output_json}")


if __name__ == "__main__":
    main()
