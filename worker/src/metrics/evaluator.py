"""OCR Accuracy Evaluation Metrics: CER, WER, and Field-Level Accuracy."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any, Sequence


def _levenshtein_distance(seq1: Sequence[Any], seq2: Sequence[Any]) -> int:
    """Compute exact Levenshtein edit distance between two sequences."""
    m, n = len(seq1), len(seq2)
    if m == 0:
        return n
    if n == 0:
        return m

    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j

    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if seq1[i - 1] == seq2[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(
                    dp[i - 1][j],      # Deletion
                    dp[i][j - 1],      # Insertion
                    dp[i - 1][j - 1],  # Substitution
                )

    return dp[m][n]


def calculate_cer(reference: str, hypothesis: str) -> dict[str, Any]:
    """
    Calculate Character Error Rate (CER) and Character Accuracy %.

    CER = (Substitutions + Deletions + Insertions) / Total Reference Characters
    """
    ref_chars = list(reference)
    hyp_chars = list(hypothesis)

    if not ref_chars:
        return {
            "cer_percent": 0.0 if not hyp_chars else 100.0,
            "char_accuracy_percent": 100.0 if not hyp_chars else 0.0,
            "edit_distance": len(hyp_chars),
            "total_ref_chars": 0,
        }

    dist = _levenshtein_distance(ref_chars, hyp_chars)
    cer = dist / len(ref_chars)
    char_acc = max(0.0, 1.0 - cer)

    return {
        "cer_percent": round(cer * 100.0, 2),
        "char_accuracy_percent": round(char_acc * 100.0, 2),
        "edit_distance": dist,
        "total_ref_chars": len(ref_chars),
    }


def calculate_wer(reference: str, hypothesis: str) -> dict[str, Any]:
    """
    Calculate Word Error Rate (WER) and Word Accuracy %.

    WER = (Substitutions + Deletions + Insertions) / Total Reference Words
    """
    ref_words = reference.split()
    hyp_words = hypothesis.split()

    if not ref_words:
        return {
            "wer_percent": 0.0 if not hyp_words else 100.0,
            "word_accuracy_percent": 100.0 if not hyp_words else 0.0,
            "edit_distance": len(hyp_words),
            "total_ref_words": 0,
        }

    dist = _levenshtein_distance(ref_words, hyp_words)
    wer = dist / len(ref_words)
    word_acc = max(0.0, 1.0 - wer)

    return {
        "wer_percent": round(wer * 100.0, 2),
        "word_accuracy_percent": round(word_acc * 100.0, 2),
        "edit_distance": dist,
        "total_ref_words": len(ref_words),
    }


def calculate_field_accuracy(reference: str, hypothesis: str) -> dict[str, Any]:
    """
    Calculate Field-Level Accuracy (Exact match ratio per line/field %).

    Field-Level Accuracy = (Exactly Matched Lines / Total Reference Lines) * 100
    """
    ref_lines = [line.strip() for line in reference.splitlines() if line.strip()]
    hyp_lines = [line.strip() for line in hypothesis.splitlines() if line.strip()]

    if not ref_lines:
        return {
            "field_accuracy_percent": 100.0 if not hyp_lines else 0.0,
            "matched_fields": 0,
            "total_fields": 0,
        }

    matched = 0
    for r_line, h_line in zip(ref_lines, hyp_lines):
        if r_line == h_line:
            matched += 1

    accuracy = (matched / len(ref_lines)) * 100.0
    return {
        "field_accuracy_percent": round(accuracy, 2),
        "matched_fields": matched,
        "total_fields": len(ref_lines),
    }


def find_ground_truth_file(image_path: str | Path) -> Path | None:
    """Find matching ground truth reference txt file for a given input image."""
    img_path = Path(image_path)
    stem = img_path.stem
    parent = img_path.parent

    candidate_names = [
        f"{stem}_gt.txt",
        f"{stem}.txt",
        f"{stem}_groundtruth.txt",
        f"{stem}_reference.txt",
    ]

    # 1. Search in image's own directory
    for name in candidate_names:
        candidate = parent / name
        if candidate.exists() and candidate.is_file():
            return candidate

    # 2. Search in worker/output/ directory
    output_dir = Path(__file__).resolve().parents[2] / "output"
    for name in candidate_names:
        candidate = output_dir / name
        if candidate.exists() and candidate.is_file():
            return candidate

    return None


def evaluate_ocr_output(
    extracted_text: str,
    image_path: str | Path,
    avg_confidence: float = 0.0,
    ground_truth_text: str | None = None,
) -> dict[str, Any]:
    """
    Evaluate OCR accuracy metrics (CER, WER, Field-Level Accuracy) for an extracted image text.
    """
    img_path = Path(image_path)
    stem = img_path.stem

    gt_file = find_ground_truth_file(img_path)
    if ground_truth_text is None and gt_file:
        try:
            ground_truth_text = gt_file.read_text(encoding="utf-8")
        except Exception:
            ground_truth_text = None

    metrics_result: dict[str, Any] = {
        "sourceImage": img_path.name,
        "averageConfidence": round(avg_confidence * 100.0, 2) if avg_confidence <= 1.0 else round(avg_confidence, 2),
        "hasGroundTruth": ground_truth_text is not None,
    }

    if ground_truth_text is not None:
        cer_info = calculate_cer(ground_truth_text, extracted_text)
        wer_info = calculate_wer(ground_truth_text, extracted_text)
        field_info = calculate_field_accuracy(ground_truth_text, extracted_text)

        metrics_result["cer"] = cer_info
        metrics_result["wer"] = wer_info
        metrics_result["fieldAccuracy"] = field_info
        metrics_result["summary"] = {
            "CER_Percent": cer_info["cer_percent"],
            "Char_Accuracy_Percent": cer_info["char_accuracy_percent"],
            "WER_Percent": wer_info["wer_percent"],
            "Word_Accuracy_Percent": wer_info["word_accuracy_percent"],
            "Field_Accuracy_Percent": field_info["field_accuracy_percent"],
        }
    else:
        metrics_result["notice"] = (
            f"Chưa tìm thấy file Ground Truth ({stem}_gt.txt). "
            "Tạo tệp ground truth để tính toán tự động CER, WER, và Field-Level Accuracy."
        )

    # Save metrics JSON to worker/output/<source_name>_metrics.json
    try:
        output_dir = Path(__file__).resolve().parents[2] / "output"
        output_dir.mkdir(parents=True, exist_ok=True)
        json_path = output_dir / f"{stem}_metrics.json"
        json_path.write_text(json.dumps(metrics_result, ensure_ascii=False, indent=2), encoding="utf-8")
        metrics_result["savedMetricsJson"] = str(json_path)
    except Exception:
        pass

    return metrics_result
