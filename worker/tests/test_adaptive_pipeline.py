"""Unit tests for Adaptive OCR Engine and Selector."""

import numpy as np
import pytest

from src.ocr.pipeline.adaptive_selector import AdaptivePreprocessor
from src.ocr.pipeline.ocr_pipeline import AdaptiveOcrEngine
from src.ocr.analyzer.image_analyzer import QualityReport


def test_adaptive_preprocessor_execution():
    img = np.ones((500, 400, 3), dtype=np.uint8) * 128

    report = QualityReport(
        width=400,
        height=500,
        blur_score=50.0,
        is_blurry=True,
        contrast_score=0.2,
        brightness=100.0,
        is_low_contrast=True,
        skew_angle=2.5,
        has_perspective=False,
        recommended_scale=1.5,
        recommended_pipeline="restoration",
    )

    processed = AdaptivePreprocessor.preprocess(img, report)
    assert processed is not None
    assert processed.shape[0] > 0
    assert processed.shape[1] > 0


def test_adaptive_ocr_engine_lifecycle():
    img = np.ones((300, 300, 3), dtype=np.uint8) * 255

    def fake_predict(image):
        return [
            {
                "page_index": 0,
                "rec_texts": ["ĐẠI HỌC BÁCH KHOA", "CHỨNG NHẬN"],
                "rec_scores": [0.95, 0.92],
            }
        ]

    def fake_format(results):
        return [
            {
                "page": 1,
                "text": "ĐẠI HỌC BÁCH KHOA\nCHỨNG NHẬN",
                "words": [
                    {"text": "ĐẠI HỌC BÁCH KHOA", "confidence": 0.95},
                    {"text": "CHỨNG NHẬN", "confidence": 0.92},
                ],
            }
        ]

    engine = AdaptiveOcrEngine(
        predict_fn=fake_predict,
        format_results_fn=fake_format,
        fallback_threshold=0.8,
        enable_adaptive=True,
        enable_fallback=True,
    )

    pages, report, score = engine.process_image(img)
    assert len(pages) == 1
    assert "ĐẠI HỌC BÁCH KHOA" in pages[0]["text"]
    assert score > 0.8
