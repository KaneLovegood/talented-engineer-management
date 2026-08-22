"""Catalog Document Extraction Pipeline Application Use Case."""

from __future__ import annotations

import os
from math import isfinite
from numbers import Real
from pathlib import Path
from typing import Any

from src.domain.classifier import AchievementTypeClassifier, GlobalCandidateClassifier
from src.domain.extractor import FieldPrimitivesExtractor, GenericAchievementExtractor
from src.domain.quality import MultiFactorQualityCalculator
from src.parsers.hybrid import HybridDocumentParser, NativeLayoutParser, OcrLayoutParser
from src.parsers.native import PyMuPDFParser
from src.parsers.ocr import PaddleOcrParser


def _dump_extracted_text(full_text: str, source_hint: str = "") -> None:
    try:
        output_dir = Path(__file__).resolve().parents[2] / "output"
        output_dir.mkdir(parents=True, exist_ok=True)

        if source_hint:
            name_stem = Path(source_hint).stem
            txt_file = output_dir / f"{name_stem}_box.txt"
        else:
            txt_file = output_dir / "extracted_box.txt"

        txt_file.write_text(full_text, encoding="utf-8")

        print("\n" + "=" * 50)
        print(" [WORKER OCR OUTPUT] NỘI DUNG ĐỌC ĐƯỢC:")
        print("=" * 50)
        print(full_text if full_text.strip() else "[RỖNG / KHÔNG TÌM THẤY TEXT]")
        print("=" * 50)
        print(f" [INFO] Đã lưu nội dung vào: {txt_file}\n")
    except Exception as error:
        print(f"[Worker] Không thể ghi debug txt file: {error}")


class CatalogExtractionPipeline:
    """Extract a document using the immutable catalog supplied with the job."""

    MAX_OCR_TEXT_CHARS_PER_PAGE = 20_000
    MAX_OCR_OUTPUT_PAGES = 100

    def __init__(
        self,
        native_parser: NativeLayoutParser | None = None,
        ocr_parser: OcrLayoutParser | None = None,
        ocr_review_confidence: float | None = None,
    ):
        self.native_parser = native_parser or PyMuPDFParser()
        self.ocr_parser = ocr_parser or PaddleOcrParser()
        review_confidence = (
            float(os.getenv("OCR_REVIEW_PAGE_CONFIDENCE", "0.75"))
            if ocr_review_confidence is None
            else ocr_review_confidence
        )
        self.document_parser = HybridDocumentParser(
            self.native_parser,
            self.ocr_parser,
            review_confidence,
        )

    def extract(
        self,
        source_path: Path,
        extraction_input: dict[str, Any],
    ) -> dict[str, Any]:
        parsed_document = self.document_parser.parse(source_path)
        pages_layout = parsed_document.pages_layout
        full_text = parsed_document.full_text
        _dump_extracted_text(full_text, str(source_path))
        warnings = list(parsed_document.warnings)
        ocr_output = self._build_ocr_output(parsed_document.ocr_pages_layout)

        catalog = extraction_input.get("catalog") or {}
        definitions = catalog.get("definitions") or []
        classification = GlobalCandidateClassifier.classify(full_text, definitions)
        if classification["result"] != "MATCH":
            achievement_types = extraction_input.get("achievementTypes") or []
            type_classification = AchievementTypeClassifier.classify(full_text, achievement_types)
            selected_type = AchievementTypeClassifier.selected_type(
                type_classification, achievement_types
            )
            fields = GenericAchievementExtractor.extract(full_text, pages_layout, selected_type)
            self._mark_ocr_provenance(fields, parsed_document.ocr_page_numbers)
            overall_quality = MultiFactorQualityCalculator.calculate_overall(fields)
            return {
                "finalStatus": "NEEDS_REVIEW",
                "classificationResult": type_classification["result"],
                "candidates": type_classification["candidates"],
                "selectedDefinitionId": None,
                "selectedDefinitionVersion": None,
                "selectedAchievementTypeId": type_classification.get("selectedAchievementTypeId"),
                "definitionHash": None,
                "fields": fields,
                "warnings": warnings
                + [
                    "Không có định nghĩa tài liệu khớp hoàn toàn; dữ liệu tổng quát cần được kiểm tra."
                ],
                "overallConfidence": overall_quality,
                "ocrOutput": ocr_output,
                "pipelineVersion": "4.1.0",
            }

        selected_definition = next(
            definition
            for definition in definitions
            if definition.get("definitionId") == classification["selectedDefinitionId"]
            and definition.get("version", 1) == classification["selectedDefinitionVersion"]
        )
        definition_by_id = {
            definition.get("definitionId"): definition for definition in definitions
        }
        candidates = [
            {
                **candidate,
                "achievementTypeId": definition_by_id.get(candidate.get("definitionId"), {}).get(
                    "achievementTypeId"
                ),
            }
            for candidate in classification["candidates"]
        ]
        configured_fields = [
            FieldPrimitivesExtractor.extract_field(field, full_text, pages_layout)
            for field in selected_definition.get("fields", [])
        ]
        selected_type = next(
            (
                item
                for item in extraction_input.get("achievementTypes") or []
                if item.get("id") == selected_definition.get("achievementTypeId")
            ),
            None,
        )
        generic_fields = GenericAchievementExtractor.extract(full_text, pages_layout, selected_type)
        field_by_key = {field["key"]: field for field in generic_fields}
        for field in configured_fields:
            generic_field = field_by_key.get(field["key"])
            if field.get("extractedValue") is not None or generic_field is None:
                field_by_key[field["key"]] = field
        fields = list(field_by_key.values())
        self._mark_ocr_provenance(fields, parsed_document.ocr_page_numbers)

        required_fields = [
            field["key"] for field in selected_definition.get("fields", []) if field.get("required")
        ]
        overall_quality = MultiFactorQualityCalculator.calculate_overall(configured_fields)
        passes_gates = MultiFactorQualityCalculator.passes_critical_gates(
            configured_fields, required_fields
        )
        identity_required = bool(
            selected_definition.get("identityPolicy", {}).get("requiredEvidence")
        ) or (selected_definition.get("verificationPolicy", {}).get("identityMatch") == "REQUIRED")
        identity_verified = (
            extraction_input.get("identityVerification", {}).get("outcome") == "MATCH"
        )
        passes_identity_gate = not identity_required or identity_verified
        passes_ocr_gate = not parsed_document.requires_review
        required_quality = selected_definition.get("verificationPolicy", {}).get(
            "requiredQualityScore", 0.9
        )
        final_status = (
            "COMPLETED"
            if overall_quality >= required_quality
            and passes_gates
            and passes_identity_gate
            and passes_ocr_gate
            else "NEEDS_REVIEW"
        )
        result_warnings = list(warnings)
        if not passes_gates:
            result_warnings.append("Dữ liệu bắt buộc chưa đạt ngưỡng tin cậy.")
        if not passes_identity_gate:
            result_warnings.append(
                "Chưa có kết quả đối chiếu danh tính đạt yêu cầu; cần kiểm tra thủ công."
            )
        return {
            "finalStatus": final_status,
            "classificationResult": "MATCH",
            "candidates": candidates,
            "selectedDefinitionId": selected_definition["definitionId"],
            "selectedDefinitionVersion": selected_definition.get("version", 1),
            "selectedAchievementTypeId": selected_definition.get("achievementTypeId"),
            "definitionHash": selected_definition.get("definitionHash"),
            "fields": fields,
            "warnings": result_warnings,
            "overallConfidence": overall_quality,
            "ocrOutput": ocr_output,
            "pipelineVersion": "4.1.0",
        }

    @classmethod
    def _build_ocr_output(cls, pages_layout: list[dict[str, Any]]) -> dict[str, Any]:
        max_chars = int(
            os.getenv("OCR_MAX_TEXT_CHARS_PER_PAGE", str(cls.MAX_OCR_TEXT_CHARS_PER_PAGE))
        )
        max_pages = int(os.getenv("OCR_MAX_OUTPUT_PAGES", str(cls.MAX_OCR_OUTPUT_PAGES)))

        pages: list[dict[str, Any]] = []
        ocr_pages = [page for page in pages_layout if page.get("sourceMethod") == "OCR"]
        for page in ocr_pages[:max_pages]:
            full_text = str(page.get("text") or "")
            confidence = page.get("averageConfidence")
            normalized_confidence = (
                float(confidence)
                if not isinstance(confidence, bool)
                and isinstance(confidence, Real)
                and isfinite(float(confidence))
                and 0.0 <= float(confidence) <= 1.0
                else None
            )
            discarded_line_count = page.get("discardedLineCount")
            pages.append(
                {
                    "averageConfidence": normalized_confidence,
                    "discardedLineCount": (
                        discarded_line_count
                        if isinstance(discarded_line_count, int)
                        and not isinstance(discarded_line_count, bool)
                        and discarded_line_count >= 0
                        else 0
                    ),
                    "page": int(page.get("page") or 1),
                    "text": full_text[:max_chars],
                    "truncated": len(full_text) > max_chars,
                }
            )
        return {
            "pages": pages,
            "truncated": len(ocr_pages) > max_pages,
        }

    @staticmethod
    def _mark_ocr_provenance(
        fields: list[dict[str, Any]], ocr_page_numbers: frozenset[int]
    ) -> None:
        for field in fields:
            for provenance in field.get("provenance", []):
                if provenance.get("sourcePage") in ocr_page_numbers:
                    provenance["method"] = "OCR"
