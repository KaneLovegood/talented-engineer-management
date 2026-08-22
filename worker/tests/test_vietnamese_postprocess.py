"""Unit tests for Vietnamese post-processing and scoring."""

from src.domain.quality import calculate_result_quality_score
from src.domain.text import (
    correct_field_by_context,
    disambiguate_numeric_field,
    normalize_vietnamese_text,
)


def test_normalize_vietnamese_text():
    raw = "  ĐẠI HỌC   QUỐC GIA  , TP.HCM   !  "
    expected = "ĐẠI HỌC QUỐC GIA, TP.HCM!"
    assert normalize_vietnamese_text(raw) == expected


def test_disambiguate_numeric_field():
    assert disambiguate_numeric_field("2O24") == "2024"
    assert disambiguate_numeric_field("OI23456789OI") == "012345678901"
    assert disambiguate_numeric_field("8.O") == "8.0"


def test_correct_field_by_context():
    assert correct_field_by_context("citizen_id", "OI23456789") == "0123456789"
    assert correct_field_by_context("candidate_name", "NGUYEN VAN A") == "NGUYEN VAN A"


def test_calculate_result_quality_score():
    pages = [
        {
            "page": 1,
            "text": "TRƯỜNG ĐẠI HỌC BÁCH KHOA\nCHỨNG NHẬN",
            "words": [
                {
                    "text": "TRƯỜNG",
                    "confidence": 0.98,
                    "bbox": {
                        "page": 1,
                        "ymin": 0.1,
                        "xmin": 0.1,
                        "ymax": 0.2,
                        "xmax": 0.3,
                    },
                },
                {
                    "text": "ĐẠI HỌC",
                    "confidence": 0.95,
                    "bbox": {
                        "page": 1,
                        "ymin": 0.1,
                        "xmin": 0.35,
                        "ymax": 0.2,
                        "xmax": 0.6,
                    },
                },
            ],
        }
    ]

    score = calculate_result_quality_score(pages)
    assert score > 0.85
