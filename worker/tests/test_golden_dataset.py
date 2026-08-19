"""Deterministic regression tests for catalog classification and primitives."""

from src.classifiers.global_candidate_classifier import GlobalCandidateClassifier
from src.extractors.primitives import FieldPrimitivesExtractor


TOEIC_DEFINITION = {
    "definitionId": "TOEIC_SCORE_REPORT",
    "version": 4,
    "classificationProfile": {
        "requiredPatterns": [],
        "indicatorPatterns": [
            {"pattern": "TOEIC", "weight": 0.6},
            {"pattern": "Total Score", "weight": 0.4},
        ],
        "negativePatterns": [],
        "threshold": 0.8,
        "margin": 0.15,
    },
}


def test_classifier_uses_an_arbitrary_definition_from_the_catalog():
    result = GlobalCandidateClassifier.classify(
        "TOEIC OFFICIAL SCORE REPORT\nTotal Score 750",
        [TOEIC_DEFINITION],
    )

    assert result["result"] == "MATCH"
    assert result["selectedDefinitionId"] == "TOEIC_SCORE_REPORT"
    assert result["selectedDefinitionVersion"] == 4


def test_unknown_document_is_not_forced_into_the_catalog():
    result = GlobalCandidateClassifier.classify(
        "RANDOM INVOICE 12345 TOTAL AMOUNT 500 PAID",
        [TOEIC_DEFINITION],
    )

    assert result["result"] == "UNKNOWN"
    assert result["selectedDefinitionId"] is None


def test_definition_classifier_tolerates_minor_ocr_errors_with_discounted_score():
    definition = {
        "definitionId": "SEMESTER_TRANSCRIPT",
        "version": 1,
        "classificationProfile": {
            "requiredPatterns": [],
            "indicatorPatterns": [
                {"pattern": "Phiếu điểm học kỳ", "weight": 1.0},
            ],
            "negativePatterns": [],
            "threshold": 0.8,
            "margin": 0.15,
        },
    }

    result = GlobalCandidateClassifier.classify(
        "PHEU DIEM HQC KY 1 - NAM HQC 2019 - 2020",
        [definition],
    )

    assert result["result"] == "MATCH"
    assert 0.8 <= result["candidates"][0]["score"] < 1.0


def test_numeric_field_uses_the_definition_validation_from_input():
    result = FieldPrimitivesExtractor.extract_field(
        {
            "key": "numeric_value",
            "type": "integer",
            "anchors": ["Total Score"],
            "validation": {"min": 0, "max": 990},
        },
        "Total Score: 750",
        [],
    )

    assert result["extractedValue"] == 750
    assert result["qualityScore"] >= 0.9
    assert "bbox" not in result["provenance"][0]


def test_enum_field_skips_interleaved_ocr_labels():
    result = FieldPrimitivesExtractor.extract_field(
        {
            "key": "level",
            "type": "enum",
            "anchors": ["CEFR"],
            "validation": {"allowed_values": ["A1", "A2", "B1", "B2", "C1", "C2"]},
        },
        "CEFR\nReading\nC1\nLevel",
        [],
    )

    assert result["extractedValue"] == "C1"


def test_date_field_normalizes_the_value_read_from_the_document():
    result = FieldPrimitivesExtractor.extract_field(
        {
            "key": "issued_date",
            "type": "date",
            "anchors": ["Ngày cấp"],
        },
        "Ngày cấp: 15/08/2026",
        [],
    )

    assert result["extractedValue"] == "2026-08-15"


def test_string_field_keeps_the_complete_value_after_its_anchor():
    result = FieldPrimitivesExtractor.extract_field(
        {
            "key": "issuer",
            "type": "string",
            "anchors": ["Issued by"],
        },
        "Issued by: Google for Education",
        [],
    )

    assert result["extractedValue"] == "Google for Education"


def test_field_anchor_tolerates_missing_vietnamese_diacritics_from_ocr():
    result = FieldPrimitivesExtractor.extract_field(
        {
            "key": "semesterAverage",
            "type": "decimal",
            "anchors": ["TB các môn"],
        },
        "TB cac mon: 9.5",
        [],
    )

    assert result["extractedValue"] == 9.5
