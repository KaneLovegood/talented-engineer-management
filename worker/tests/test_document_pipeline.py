from pathlib import Path
from types import SimpleNamespace
from typing import Any, Dict, List
import sys

from src.parsers.paddleocr_parser import PaddleOcrParser
from src.worker import IeltsExtractionPipeline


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


class FakeNativeParser:
    def __init__(self, text: str):
        self.text = text
        self.paths: list[str] = []

    def extract_layout(self, file_path: str) -> List[Dict[str, Any]]:
        self.paths.append(file_path)
        return [{"page": 1, "text": self.text, "width": 600, "height": 800, "words": []}]


class FakeOcrParser:
    def __init__(self, text: str = IELTS_TEXT, error: Exception | None = None):
        self.text = text
        self.error = error
        self.paths: list[Path] = []

    def extract_layout(self, source_path: Path) -> List[Dict[str, Any]]:
        self.paths.append(source_path)
        if self.error:
            raise self.error
        return [{"page": 1, "text": self.text, "width": 1, "height": 1, "words": []}]


def test_pipeline_uses_ocr_when_the_native_text_layer_is_empty(tmp_path: Path):
    source = tmp_path / "scanned.pdf"
    source.write_bytes(b"%PDF-1.7")
    native = FakeNativeParser("")
    ocr = FakeOcrParser()

    result = IeltsExtractionPipeline(native_parser=native, ocr_parser=ocr).extract(source)

    assert ocr.paths == [source]
    assert result["classificationResult"] == "MATCH"
    assert next(field for field in result["fields"] if field["key"] == "overall_score")[
        "extractedValue"
    ] == 7.5
    assert all(
        provenance["method"] == "OCR"
        for field in result["fields"]
        for provenance in field["provenance"]
    )


def test_pipeline_keeps_native_text_without_initializing_ocr(tmp_path: Path):
    source = tmp_path / "digital.pdf"
    source.write_bytes(b"%PDF-1.7")
    native = FakeNativeParser(IELTS_TEXT)
    ocr = FakeOcrParser(error=AssertionError("OCR should not run"))

    result = IeltsExtractionPipeline(native_parser=native, ocr_parser=ocr).extract(source)

    assert ocr.paths == []
    assert result["classificationResult"] == "MATCH"


def test_pipeline_classifies_and_extracts_a_standard_ielts_ocr_layout(tmp_path: Path):
    source = tmp_path / "standard-ielts.jpg"
    source.write_bytes(b"\xff\xd8\xff\xe0")

    result = IeltsExtractionPipeline(
        native_parser=FakeNativeParser(""),
        ocr_parser=FakeOcrParser(STANDARD_IELTS_OCR_TEXT),
    ).extract(source)

    assert result["classificationResult"] == "MATCH"
    fields = {field["key"]: field["extractedValue"] for field in result["fields"]}
    assert fields["overall_score"] == 7.0
    assert fields["listening_score"] == 8.0
    assert fields["level"] == "C1"


def test_pipeline_returns_reviewable_output_when_ocr_is_unavailable(tmp_path: Path):
    source = tmp_path / "scanned.pdf"
    source.write_bytes(b"%PDF-1.7")

    result = IeltsExtractionPipeline(
        native_parser=FakeNativeParser(""),
        ocr_parser=FakeOcrParser(error=RuntimeError("model unavailable")),
    ).extract(source)

    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert result["classificationResult"] == "UNKNOWN"
    assert any("OCR" in warning for warning in result["warnings"])
    assert "model unavailable" not in str(result["warnings"])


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


def test_paddleocr_parser_disables_mkldnn_by_default(monkeypatch):
    received_options: Dict[str, Any] = {}

    class FakePaddleOcr:
        def __init__(self, **options: Any):
            received_options.update(options)

        def predict(self, _source: str):
            return []

    monkeypatch.delenv("OCR_ENABLE_MKLDNN", raising=False)
    monkeypatch.setitem(sys.modules, "paddleocr", SimpleNamespace(PaddleOCR=FakePaddleOcr))

    pages = PaddleOcrParser().extract_layout(Path("evidence.jpg"))

    assert pages == []
    assert received_options["enable_mkldnn"] is False
