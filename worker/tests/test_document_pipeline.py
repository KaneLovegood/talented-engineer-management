import sys
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from src.parsers.paddleocr_parser import PaddleOcrParser
from src.worker import CatalogExtractionPipeline

IELTS_TEXT = """INTERNATIONAL ENGLISH LANGUAGE TESTING SYSTEM
Test Report Form
Candidate Name: NGUYEN VAN A
Listening: 8.0
Reading: 7.5
Writing: 6.5
Speaking: 7.0
Overall Band Score: 7.5
"""

STANDARD_IELTS_OCR_TEXT = """IELTS
Test Report Form
Family Name
STUDENT
First Name(s)
TEST
Test Results
Listening
8.0
Reading
6.5
Writing
6.0
Speaking
6.5
Overall
Band
7.0
Score
CEFR
Level
C1
"""

IELTS_DEFINITION = {
    "definitionId": "IELTS_TEST_REPORT",
    "version": 7,
    "definitionHash": "fixture-ielts-hash",
    "achievementTypeId": "type-certificate",
    "classificationProfile": {
        "requiredPatterns": [],
        "indicatorPatterns": [
            {"pattern": "IELTS", "weight": 0.6},
            {"pattern": "INTERNATIONAL ENGLISH LANGUAGE TESTING SYSTEM", "weight": 0.6},
            {"pattern": "Test Report Form", "weight": 0.3},
            {"pattern": "Overall", "weight": 0.15},
        ],
        "negativePatterns": [],
        "threshold": 0.8,
        "margin": 0.15,
    },
    "fields": [
        {
            "key": "candidate_name",
            "type": "string",
            "required": True,
            "strategy": "nearest_right",
            "anchors": ["Candidate Name", "Family Name"],
        },
        {
            "key": "numeric_value",
            "type": "decimal",
            "required": True,
            "strategy": "nearest_right",
            "anchors": ["Overall Band Score", "Overall"],
            "validation": {"min": 0, "max": 9},
        },
        *[
            {
                "key": f"{skill}_score",
                "type": "decimal",
                "required": False,
                "strategy": "nearest_right",
                "anchors": [skill.title()],
                "validation": {"min": 0, "max": 9},
            }
            for skill in ["listening", "reading", "writing", "speaking"]
        ],
        {
            "key": "level",
            "type": "enum",
            "required": False,
            "strategy": "nearest_right",
            "anchors": ["CEFR Level", "CEFR"],
            "validation": {"allowed_values": ["A1", "A2", "B1", "B2", "C1", "C2"]},
        },
    ],
    "verificationPolicy": {"requiredQualityScore": 0.9},
}
IELTS_EXTRACTION_INPUT = {
    "catalog": {
        "snapshotId": "fixture-catalog",
        "hash": "fixture-catalog-hash",
        "definitions": [IELTS_DEFINITION],
    },
    "achievementTypes": [
        {
            "id": "type-certificate",
            "code": "CERTIFICATE",
            "name": "Chứng chỉ IELTS",
            "description": "Chứng chỉ ngoại ngữ",
            "attributesSchema": [],
        }
    ],
}


class FakeNativeParser:
    def __init__(self, text: str):
        self.text = text
        self.paths: list[str] = []

    def extract_layout(self, file_path: str) -> list[dict[str, Any]]:
        self.paths.append(file_path)
        return [{"page": 1, "text": self.text, "width": 600, "height": 800, "words": []}]


class FakeOcrParser:
    def __init__(
        self,
        text: str = IELTS_TEXT,
        error: Exception | None = None,
        average_confidence: float | None = None,
    ):
        self.text = text
        self.error = error
        self.average_confidence = average_confidence
        self.paths: list[Path] = []

    def extract_layout(self, source_path: Path) -> list[dict[str, Any]]:
        self.paths.append(source_path)
        if self.error:
            raise self.error
        page = {"page": 1, "text": self.text, "width": 1, "height": 1, "words": []}
        if self.average_confidence is not None:
            page["averageConfidence"] = self.average_confidence
        return [page]


class FakePagesParser:
    def __init__(self, pages: list[dict[str, Any]]):
        self.pages = pages
        self.paths: list[Any] = []

    def extract_layout(self, source_path: Any) -> list[dict[str, Any]]:
        self.paths.append(source_path)
        return deepcopy(self.pages)


def test_pipeline_uses_ocr_when_the_native_text_layer_is_empty(tmp_path: Path):
    source = tmp_path / "scanned.pdf"
    source.write_bytes(b"%PDF-1.7")
    native = FakeNativeParser("")
    ocr = FakeOcrParser()

    result = CatalogExtractionPipeline(native_parser=native, ocr_parser=ocr).extract(
        source, IELTS_EXTRACTION_INPUT
    )

    assert ocr.paths == [source]
    assert result["classificationResult"] == "MATCH"
    assert (
        next(field for field in result["fields"] if field["key"] == "numeric_value")[
            "extractedValue"
        ]
        == 7.5
    )
    assert all(
        provenance["method"] == "OCR"
        for field in result["fields"]
        for provenance in field["provenance"]
    )
    assert result["ocrOutput"] == {
        "truncated": False,
        "pages": [
            {
                "averageConfidence": None,
                "discardedLineCount": 0,
                "page": 1,
                "text": IELTS_TEXT,
                "truncated": False,
            }
        ],
    }


def test_pipeline_keeps_native_text_without_initializing_ocr(tmp_path: Path):
    source = tmp_path / "digital.pdf"
    source.write_bytes(b"%PDF-1.7")
    native = FakeNativeParser(IELTS_TEXT)
    ocr = FakeOcrParser(error=AssertionError("OCR should not run"))

    result = CatalogExtractionPipeline(native_parser=native, ocr_parser=ocr).extract(
        source, IELTS_EXTRACTION_INPUT
    )

    assert ocr.paths == []
    assert result["classificationResult"] == "MATCH"
    assert result["ocrOutput"] == {"pages": [], "truncated": False}


def test_pipeline_replaces_only_low_quality_pages_with_ocr(tmp_path: Path):
    source = tmp_path / "hybrid.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = deepcopy(IELTS_EXTRACTION_INPUT)
    extraction_input["catalog"]["definitions"][0]["fields"] = extraction_input["catalog"][
        "definitions"
    ][0]["fields"][:2]
    native = FakePagesParser(
        [
            {
                "page": 1,
                "text": (
                    "INTERNATIONAL ENGLISH LANGUAGE TESTING SYSTEM\n"
                    "Test Report Form\nCandidate Name: NGUYEN VAN A"
                ),
                "width": 600,
                "height": 800,
                "words": [],
            },
            {"page": 2, "text": "", "width": 600, "height": 800, "words": []},
        ]
    )
    ocr = FakePagesParser(
        [
            {
                "page": 1,
                "text": "THIS OCR TEXT MUST NOT REPLACE THE DIGITAL PAGE",
                "averageConfidence": 0.2,
                "width": 1200,
                "height": 1600,
                "words": [],
            },
            {
                "page": 2,
                "text": "Overall Band Score: 7.5",
                "averageConfidence": 0.96,
                "width": 1200,
                "height": 1600,
                "words": [],
            },
        ]
    )

    result = CatalogExtractionPipeline(native_parser=native, ocr_parser=ocr).extract(
        source, extraction_input
    )

    fields = {field["key"]: field for field in result["fields"]}
    assert result["finalStatus"] == "COMPLETED"
    assert fields["candidate_name"]["extractedValue"] == "NGUYEN VAN A"
    assert fields["candidate_name"]["provenance"][0]["sourcePage"] == 1
    assert fields["candidate_name"]["provenance"][0]["method"] == "LAYOUT_PRIMITIVE"
    assert fields["numeric_value"]["extractedValue"] == 7.5
    assert fields["numeric_value"]["provenance"][0]["sourcePage"] == 2
    assert fields["numeric_value"]["provenance"][0]["method"] == "OCR"
    assert result["ocrOutput"] == {
        "truncated": False,
        "pages": [
            {
                "averageConfidence": 0.2,
                "discardedLineCount": 0,
                "page": 1,
                "text": "THIS OCR TEXT MUST NOT REPLACE THE DIGITAL PAGE",
                "truncated": False,
            },
            {
                "averageConfidence": 0.96,
                "discardedLineCount": 0,
                "page": 2,
                "text": "Overall Band Score: 7.5",
                "truncated": False,
            },
        ],
    }


def test_pipeline_requires_review_for_a_low_confidence_ocr_page(tmp_path: Path):
    source = tmp_path / "low-confidence.jpg"
    source.write_bytes(b"\xff\xd8\xff\xe0")

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(""),
        ocr_parser=FakeOcrParser(IELTS_TEXT, average_confidence=0.7),
        ocr_review_confidence=0.75,
    ).extract(source, IELTS_EXTRACTION_INPUT)

    assert result["classificationResult"] == "MATCH"
    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert any("độ tin cậy OCR thấp" in warning for warning in result["warnings"])


def test_pipeline_requires_review_when_identity_evidence_is_not_verified(
    tmp_path: Path,
):
    source = tmp_path / "identity-required.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = deepcopy(IELTS_EXTRACTION_INPUT)
    extraction_input["catalog"]["definitions"][0]["identityPolicy"] = {
        "requiredEvidence": [{"type": "NAME", "match": "NORMALIZED"}]
    }
    extraction_input["catalog"]["definitions"][0]["verificationPolicy"]["identityMatch"] = (
        "REQUIRED"
    )

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(IELTS_TEXT),
        ocr_parser=FakeOcrParser(error=AssertionError("OCR should not run")),
    ).extract(source, extraction_input)

    assert result["classificationResult"] == "MATCH"
    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert any("danh tính" in warning for warning in result["warnings"])


def test_pipeline_classifies_and_extracts_a_standard_ielts_ocr_layout(tmp_path: Path):
    source = tmp_path / "standard-ielts.jpg"
    source.write_bytes(b"\xff\xd8\xff\xe0")

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(""),
        ocr_parser=FakeOcrParser(STANDARD_IELTS_OCR_TEXT),
    ).extract(source, IELTS_EXTRACTION_INPUT)

    assert result["classificationResult"] == "MATCH"
    fields = {field["key"]: field["extractedValue"] for field in result["fields"]}
    assert fields["numeric_value"] == 7.0
    assert fields["listening_score"] == 8.0
    assert fields["level"] == "C1"
    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert any("không có độ tin cậy OCR" in warning for warning in result["warnings"])


def test_pipeline_returns_reviewable_output_when_ocr_is_unavailable(tmp_path: Path):
    source = tmp_path / "scanned.pdf"
    source.write_bytes(b"%PDF-1.7")

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(""),
        ocr_parser=FakeOcrParser(error=RuntimeError("model unavailable")),
    ).extract(source, IELTS_EXTRACTION_INPUT)

    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert result["classificationResult"] == "UNKNOWN"
    assert any("OCR" in warning for warning in result["warnings"])
    assert "model unavailable" not in str(result["warnings"])


def test_pipeline_cannot_complete_from_weak_native_text_when_ocr_fails(
    tmp_path: Path,
):
    source = tmp_path / "weak-native.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = {
        "catalog": {
            "definitions": [
                {
                    "definitionId": "TOEIC_SCORE_REPORT",
                    "version": 1,
                    "achievementTypeId": "type-certificate",
                    "classificationProfile": {
                        "requiredPatterns": [],
                        "indicatorPatterns": [{"pattern": "TOEIC", "weight": 1.0}],
                        "negativePatterns": [],
                        "threshold": 0.8,
                        "margin": 0.15,
                    },
                    "fields": [
                        {
                            "key": "numeric_value",
                            "type": "integer",
                            "required": True,
                            "anchors": ["Total Score"],
                            "validation": {"min": 0, "max": 990},
                        }
                    ],
                    "verificationPolicy": {"requiredQualityScore": 0.9},
                }
            ]
        },
        "achievementTypes": [
            {
                "id": "type-certificate",
                "code": "CERTIFICATE",
                "name": "Certificate",
                "attributesSchema": [],
            }
        ],
    }

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser("TOEIC\nTotal Score: 750"),
        ocr_parser=FakeOcrParser(error=RuntimeError("model unavailable")),
    ).extract(source, extraction_input)

    assert result["classificationResult"] == "MATCH"
    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert any("OCR" in warning for warning in result["warnings"])


def test_paddleocr_parser_normalizes_text_from_every_page():
    class FakePredictor:
        def predict(self, _source: str):
            return [
                {"page_index": 0, "rec_texts": ["Candidate Name", "NGUYEN VAN A"]},
                {"page_index": 1, "rec_texts": ["Overall Band Score", "7.5"]},
            ]

    pages = PaddleOcrParser(predictor=FakePredictor()).extract_layout(Path("evidence.pdf"))

    assert [page["page"] for page in pages] == [1, 2]
    assert pages[0]["text"] == "Candidate Name\nNGUYEN VAN A"
    assert pages[1]["text"] == "Overall Band Score\n7.5"
    assert all("bbox" not in word for page in pages for word in page["words"])


def test_paddleocr_parser_preserves_scores_and_normalized_real_boxes():
    class FakeImage:
        shape = (1000, 500, 3)

    class FakePredictor:
        def predict(self, _source: str):
            return [
                {
                    "page_index": 0,
                    "rec_texts": ["Candidate Name", "unreliable noise"],
                    "rec_scores": [0.96, 0.4],
                    "rec_boxes": [[50, 100, 450, 200], [5, 5, 20, 20]],
                    "doc_preprocessor_res": {"output_img": FakeImage()},
                }
            ]

    pages = PaddleOcrParser(predictor=FakePredictor(), min_line_confidence=0.6).extract_layout(
        Path("evidence.jpg")
    )

    assert pages[0]["text"] == "Candidate Name"
    assert pages[0]["averageConfidence"] == 0.68
    assert pages[0]["discardedLineCount"] == 1
    assert pages[0]["words"] == [
        {
            "text": "Candidate Name",
            "confidence": 0.96,
            "bbox": {
                "page": 1,
                "ymin": 0.1,
                "xmin": 0.1,
                "ymax": 0.2,
                "xmax": 0.9,
            },
        }
    ]


def test_paddleocr_parser_rejects_an_invalid_line_confidence_threshold():
    with pytest.raises(ValueError, match="min_line_confidence"):
        PaddleOcrParser(predictor=object(), min_line_confidence=1.1)


def test_paddleocr_parser_disables_mkldnn_by_default(monkeypatch):
    received_options: dict[str, Any] = {}

    class FakePaddleOcr:
        def __init__(self, **options: Any):
            received_options.update(options)

        def predict(self, _source: str):
            return []

    monkeypatch.delenv("OCR_ENABLE_MKLDNN", raising=False)
    monkeypatch.delenv("OCR_MODEL_VARIANT", raising=False)
    monkeypatch.delenv("OCR_DEVICE", raising=False)
    monkeypatch.setitem(sys.modules, "paddleocr", SimpleNamespace(PaddleOCR=FakePaddleOcr))

    pages = PaddleOcrParser().extract_layout(Path("evidence.jpg"))

    assert pages == []
    assert received_options["enable_mkldnn"] is False
    assert received_options["device"] == "cpu"
    assert received_options["text_detection_model_name"] == "PP-OCRv6_small_det"
    assert received_options["text_recognition_model_name"] == "PP-OCRv6_small_rec"
