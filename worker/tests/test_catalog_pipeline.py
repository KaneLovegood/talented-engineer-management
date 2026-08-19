from pathlib import Path
from typing import Any, Dict, List

from src.worker import CatalogExtractionPipeline


class FakeNativeParser:
    def __init__(self, text: str):
        self.text = text

    def extract_layout(self, _file_path: str) -> List[Dict[str, Any]]:
        return [
            {
                "page": 1,
                "text": self.text,
                "width": 600,
                "height": 800,
                "words": [],
            }
        ]


class FailingOcrParser:
    def extract_layout(self, _source_path: Path) -> List[Dict[str, Any]]:
        raise AssertionError("OCR should not run for a digital document")


def test_pipeline_uses_the_definition_and_achievement_type_from_job_input(
    tmp_path: Path,
):
    source = tmp_path / "toeic-score-report.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = {
        "catalog": {
            "snapshotId": "catalog-test",
            "hash": "catalog-hash",
            "definitions": [
                {
                    "definitionId": "TOEIC_SCORE_REPORT",
                    "version": 4,
                    "definitionHash": "toeic-definition-hash",
                    "achievementTypeId": "type-certificate",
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
                    "fields": [
                        {
                            "key": "numeric_value",
                            "type": "integer",
                            "required": True,
                            "strategy": "nearest_right",
                            "anchors": ["Total Score"],
                            "validation": {"min": 0, "max": 990},
                        }
                    ],
                    "verificationPolicy": {"requiredQualityScore": 0.9},
                }
            ],
        },
        "achievementTypes": [
            {
                "id": "type-certificate",
                "code": "CERTIFICATE",
                "name": "Chứng chỉ",
                "description": "Chứng chỉ ngoại ngữ hoặc chuyên môn",
                "attributesSchema": [],
            }
        ],
    }
    text = """TOEIC OFFICIAL SCORE REPORT
Candidate: NGUYEN VAN A
Total Score: 750
"""

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(text),
        ocr_parser=FailingOcrParser(),
    ).extract(source, extraction_input)

    assert result["classificationResult"] == "MATCH"
    assert result["selectedDefinitionId"] == "TOEIC_SCORE_REPORT"
    assert result["selectedDefinitionVersion"] == 4
    assert result["selectedAchievementTypeId"] == "type-certificate"
    assert result["candidates"][0]["achievementTypeId"] == "type-certificate"
    assert result["definitionHash"] == "toeic-definition-hash"
    assert next(field for field in result["fields"] if field["key"] == "numeric_value")[
        "extractedValue"
    ] == 750
    assert next(field for field in result["fields"] if field["key"] == "title")[
        "extractedValue"
    ] == "TOEIC OFFICIAL SCORE REPORT"


def test_pipeline_builds_a_reviewable_candidate_from_achievement_type_input(
    tmp_path: Path,
):
    source = tmp_path / "semester-transcript.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = {
        "catalog": {
            "snapshotId": "catalog-without-document-definitions",
            "hash": "catalog-hash",
            "definitions": [],
        },
        "achievementTypes": [
            {
                "id": "type-transcript",
                "code": "ACADEMIC_TRANSCRIPT",
                "name": "Bảng điểm học tập",
                "description": "Bảng điểm và kết quả học tập của sinh viên",
                "classificationAliases": ["Phiếu điểm học kỳ"],
                "attributesSchema": [
                    {
                        "key": "semesterAverage",
                        "label": "TB các môn",
                        "type": "number",
                        "required": True,
                    }
                ],
            },
            {
                "id": "type-certificate",
                "code": "CERTIFICATE",
                "name": "Chứng chỉ",
                "description": "Chứng chỉ ngoại ngữ hoặc chuyên môn",
                "attributesSchema": [],
            },
        ],
    }
    text = """SỞ GIÁO DỤC VÀ ĐÀO TẠO TP.HCM
TRƯỜNG THCS - THPT NGUYỄN KHUYẾN
PHIẾU ĐIỂM HỌC KỲ 1 - NĂM HỌC 2019 - 2020
Họ và tên học sinh: NGUYỄN VĂN A
TB các môn: 9.5
TPHCM, ngày 30/12/2019
Giáo viên chủ nhiệm
"""

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(text),
        ocr_parser=FailingOcrParser(),
    ).extract(source, extraction_input)

    fields = {field["key"]: field["extractedValue"] for field in result["fields"]}
    title_field = next(field for field in result["fields"] if field["key"] == "title")
    assert result["classificationResult"] == "MATCH"
    assert result["selectedDefinitionId"] is None
    assert result["selectedAchievementTypeId"] == "type-transcript"
    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert fields["title"] == "PHIẾU ĐIỂM HỌC KỲ 1 - NĂM HỌC 2019 - 2020"
    assert fields["issuer"] == "TRƯỜNG THCS - THPT NGUYỄN KHUYẾN"
    assert fields["issued_date"] == "2019-12-30"
    assert fields["numeric_value"] == 9.5
    assert fields["semesterAverage"] == 9.5
    assert title_field["provenance"][0]["sourcePage"] == 1
    assert "bbox" not in title_field["provenance"][0]


def test_pipeline_tolerates_ocr_errors_while_matching_an_input_alias(tmp_path: Path):
    source = tmp_path / "ocr-semester-transcript.jpg"
    source.write_bytes(b"\xff\xd8\xff")
    extraction_input = {
        "catalog": {
            "snapshotId": "catalog-without-document-definitions",
            "hash": "catalog-hash",
            "definitions": [],
        },
        "achievementTypes": [
            {
                "id": "type-transcript",
                "code": "ACADEMIC_TRANSCRIPT",
                "name": "Bảng điểm học tập",
                "description": "Bảng điểm và kết quả học tập của sinh viên",
                "classificationAliases": ["Phiếu điểm học kỳ"],
                "attributesSchema": [
                    {
                        "key": "semesterAverage",
                        "label": "TB các môn",
                        "type": "number",
                    }
                ],
            }
        ],
    }
    ocr_text = """S GIÃO DUC & DÁO TAO TPHCM
TRUÒNG THCS-THPT NGUYEN KHUYEN
PHEU DIÉM HQC KY 1 - NÃM HQC 2019 - 2020
TB cac mon
9.5
TPHCM, ngày 30/12/2019
"""

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(ocr_text),
        ocr_parser=FailingOcrParser(),
    ).extract(source, extraction_input)

    fields = {field["key"]: field["extractedValue"] for field in result["fields"]}
    assert result["classificationResult"] == "MATCH"
    assert result["selectedAchievementTypeId"] == "type-transcript"
    assert result["candidates"][0]["score"] < 0.9
    assert fields["title"] == "PHEU DIÉM HQC KY 1 - NÃM HQC 2019 - 2020"
    assert fields["semesterAverage"] == 9.5


def test_pipeline_uses_a_low_confidence_score_fallback_for_a_dynamic_type(
    tmp_path: Path,
):
    source = tmp_path / "language-score-report.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = {
        "catalog": {
            "snapshotId": "catalog-without-document-definitions",
            "hash": "catalog-hash",
            "definitions": [],
        },
        "achievementTypes": [
            {
                "id": "type-certificate",
                "code": "CERTIFICATE",
                "name": "Chứng chỉ chuyên môn",
                "description": "Chứng chỉ ngoại ngữ hoặc chuyên môn",
                "classificationAliases": ["Score report"],
                "attributesSchema": [],
            }
        ],
    }
    text = """ACME LANGUAGE ASSESSMENT
OFFICIAL SCORE REPORT
Candidate: NGUYEN VAN A
Total Score: 750
"""

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(text),
        ocr_parser=FailingOcrParser(),
    ).extract(source, extraction_input)

    numeric_field = next(
        field for field in result["fields"] if field["key"] == "numeric_value"
    )
    assert result["selectedAchievementTypeId"] == "type-certificate"
    assert result["finalStatus"] == "NEEDS_REVIEW"
    assert numeric_field["extractedValue"] == 750
    assert numeric_field["confidenceLevel"] == "LOW"


def test_numeric_fallback_does_not_treat_an_academic_year_as_a_score(
    tmp_path: Path,
):
    source = tmp_path / "transcript-without-readable-score.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = {
        "catalog": {
            "snapshotId": "catalog-without-document-definitions",
            "hash": "catalog-hash",
            "definitions": [],
        },
        "achievementTypes": [
            {
                "id": "type-transcript",
                "code": "ACADEMIC_TRANSCRIPT",
                "name": "Bảng điểm học tập",
                "description": "Bảng điểm và kết quả học tập",
                "classificationAliases": ["Phiếu điểm học kỳ"],
                "attributesSchema": [],
            }
        ],
    }
    text = """TRƯỜNG ĐẠI HỌC ABC
PHIẾU ĐIỂM HỌC KỲ 1 - NĂM HỌC 2019 - 2020
Điểm trung bình: không đọc được
"""

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser(text),
        ocr_parser=FailingOcrParser(),
    ).extract(source, extraction_input)

    numeric_field = next(
        field for field in result["fields"] if field["key"] == "numeric_value"
    )
    assert numeric_field["extractedValue"] is None


def test_pipeline_keeps_overlapping_dynamic_type_matches_ambiguous(tmp_path: Path):
    source = tmp_path / "ambiguous-result.pdf"
    source.write_bytes(b"%PDF-1.7")
    extraction_input = {
        "catalog": {
            "snapshotId": "catalog-without-document-definitions",
            "hash": "catalog-hash",
            "definitions": [],
        },
        "achievementTypes": [
            {
                "id": "type-a",
                "code": "TYPE_A",
                "name": "Loại A",
                "description": "",
                "classificationAliases": ["Official result"],
                "attributesSchema": [],
            },
            {
                "id": "type-b",
                "code": "TYPE_B",
                "name": "Loại B",
                "description": "",
                "classificationAliases": ["Official result"],
                "attributesSchema": [],
            },
        ],
    }

    result = CatalogExtractionPipeline(
        native_parser=FakeNativeParser("OFFICIAL RESULT\nCandidate: NGUYEN VAN A"),
        ocr_parser=FailingOcrParser(),
    ).extract(source, extraction_input)

    assert result["classificationResult"] == "AMBIGUOUS"
    assert result["selectedAchievementTypeId"] is None
    assert result["finalStatus"] == "NEEDS_REVIEW"
