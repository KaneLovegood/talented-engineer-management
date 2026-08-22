"""Unit tests for OCR evaluation metrics (CER, WER, Field-Level Accuracy)."""

from src.metrics.evaluator import (
    calculate_cer,
    calculate_field_accuracy,
    calculate_wer,
    evaluate_ocr_output,
)


def test_calculate_cer_exact_match():
    ref = "Xin chào Việt Nam"
    hyp = "Xin chào Việt Nam"
    result = calculate_cer(ref, hyp)
    assert result["cer_percent"] == 0.0
    assert result["char_accuracy_percent"] == 100.0


def test_calculate_cer_with_errors():
    ref = "VietOCR"
    hyp = "Viet0CR"  # 1 character substitution ('O' -> '0')
    result = calculate_cer(ref, hyp)
    assert result["cer_percent"] > 0.0
    assert result["edit_distance"] == 1


def test_calculate_wer_exact_match():
    ref = "The table shows a breakdown of languages"
    hyp = "The table shows a breakdown of languages"
    result = calculate_wer(ref, hyp)
    assert result["wer_percent"] == 0.0
    assert result["word_accuracy_percent"] == 100.0


def test_calculate_wer_with_errors():
    ref = "The table shows a breakdown"
    hyp = "The table shows one breakdown"  # 1 word substitution
    result = calculate_wer(ref, hyp)
    assert result["wer_percent"] == 20.0  # 1/5 words = 20%
    assert result["word_accuracy_percent"] == 80.0


def test_calculate_field_accuracy():
    ref = "Language Women Men\nMandarin 27% 14%\nSpanish 19% 19%"
    hyp = "Language Women Men\nMandarin 27% 14%\nSpanish 19% 20%"  # line 3 differs
    result = calculate_field_accuracy(ref, hyp)
    assert result["matched_fields"] == 2
    assert result["total_fields"] == 3
    assert result["field_accuracy_percent"] == 66.67


def test_evaluate_ocr_output_with_ground_truth(tmp_path):
    img_file = tmp_path / "sample.jpg"
    img_file.touch()

    gt_file = tmp_path / "sample_gt.txt"
    gt_file.write_text("Header Line\nField 1 Value", encoding="utf-8")

    hypothesis = "Header Line\nField 1 Value"

    result = evaluate_ocr_output(hypothesis, img_file, avg_confidence=0.98)
    assert result["hasGroundTruth"] is True
    assert result["cer"]["cer_percent"] == 0.0
    assert result["wer"]["wer_percent"] == 0.0
    assert result["fieldAccuracy"]["field_accuracy_percent"] == 100.0
