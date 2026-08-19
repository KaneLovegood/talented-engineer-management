"""Page-level native-text/OCR selection for achievement evidence."""

from __future__ import annotations

from copy import deepcopy
from dataclasses import dataclass
from math import isfinite
from numbers import Real
from pathlib import Path
from typing import Any, Dict, List, Protocol

from src.evaluator.digital_quality import DigitalQualityEvaluator


class NativeLayoutParser(Protocol):
    def extract_layout(self, source_path: str) -> List[Dict[str, Any]]: ...


class OcrLayoutParser(Protocol):
    def extract_layout(self, source_path: Path) -> List[Dict[str, Any]]: ...


@dataclass(frozen=True)
class ParsedDocument:
    pages_layout: List[Dict[str, Any]]
    ocr_pages_layout: List[Dict[str, Any]]
    warnings: List[str]
    ocr_page_numbers: frozenset[int]
    low_confidence_ocr_page_numbers: frozenset[int]
    requires_review: bool

    @property
    def full_text(self) -> str:
        return "\n".join(str(page.get("text") or "") for page in self.pages_layout)


class HybridDocumentParser:
    """Keep reliable native pages and replace only weak pages with OCR output."""

    def __init__(
        self,
        native_parser: NativeLayoutParser,
        ocr_parser: OcrLayoutParser,
        review_confidence: float,
    ):
        if not 0.0 <= review_confidence <= 1.0:
            raise ValueError("review_confidence must be between 0 and 1")
        self._native_parser = native_parser
        self._ocr_parser = ocr_parser
        self._review_confidence = review_confidence

    def parse(self, source_path: Path) -> ParsedDocument:
        native_pages = [
            self._with_source(page, "NATIVE_PDF", index)
            for index, page in enumerate(
                self._native_parser.extract_layout(str(source_path))
            )
        ]
        weak_page_numbers = {
            self._page_number(page, index)
            for index, page in enumerate(native_pages)
            if not DigitalQualityEvaluator.evaluate_page_text(
                str(page.get("text") or "")
            )["is_digital"]
        }
        if native_pages and not weak_page_numbers:
            return ParsedDocument(
                native_pages, [], [], frozenset(), frozenset(), False
            )

        try:
            ocr_pages = [
                self._with_source(page, "OCR", index)
                for index, page in enumerate(
                    self._ocr_parser.extract_layout(source_path)
                )
            ]
        except Exception:
            return ParsedDocument(
                native_pages,
                [],
                [
                    "OCR tạm thời không khả dụng; vui lòng kiểm tra và nhập dữ liệu thủ công."
                ],
                frozenset(),
                frozenset(),
                True,
            )

        usable_ocr_pages = {
            self._page_number(page, index): page
            for index, page in enumerate(ocr_pages)
            if str(page.get("text") or "").strip()
        }
        merged_pages: List[Dict[str, Any]] = []
        used_ocr_page_numbers: set[int] = set()
        native_page_numbers: set[int] = set()

        for index, native_page in enumerate(native_pages):
            page_number = self._page_number(native_page, index)
            native_page_numbers.add(page_number)
            replacement = usable_ocr_pages.get(page_number)
            if page_number in weak_page_numbers and replacement is not None:
                merged_pages.append(replacement)
                used_ocr_page_numbers.add(page_number)
            else:
                merged_pages.append(native_page)

        for page_number, ocr_page in usable_ocr_pages.items():
            if page_number not in native_page_numbers:
                merged_pages.append(ocr_page)
                used_ocr_page_numbers.add(page_number)

        merged_pages.sort(key=lambda page: int(page.get("page") or 1))
        warnings: List[str] = []
        unresolved_pages = sorted(weak_page_numbers - used_ocr_page_numbers)
        if unresolved_pages or (not native_pages and not used_ocr_page_numbers):
            page_list = ", ".join(str(page) for page in unresolved_pages)
            page_suffix = f" ở trang {page_list}" if page_list else ""
            warnings.append(
                f"OCR không nhận diện được nội dung{page_suffix}; vui lòng nhập dữ liệu thủ công."
            )

        low_confidence_pages = {
            page_number
            for page_number in used_ocr_page_numbers
            if self._is_low_confidence(usable_ocr_pages[page_number])
        }
        missing_confidence_pages = {
            page_number
            for page_number in used_ocr_page_numbers
            if self._ocr_confidence(usable_ocr_pages[page_number]) is None
        }
        for page_number in sorted(low_confidence_pages):
            confidence = self._ocr_confidence(usable_ocr_pages[page_number])
            assert confidence is not None
            warnings.append(
                f"Trang {page_number} có độ tin cậy OCR thấp ({confidence:.0%}); "
                "cần kiểm tra thủ công."
            )
        for page_number in sorted(missing_confidence_pages):
            warnings.append(
                f"Trang {page_number} không có độ tin cậy OCR; cần kiểm tra thủ công."
            )

        return ParsedDocument(
            merged_pages,
            ocr_pages,
            warnings,
            frozenset(used_ocr_page_numbers),
            frozenset(low_confidence_pages),
            bool(
                low_confidence_pages
                or missing_confidence_pages
                or unresolved_pages
                or (not native_pages and not used_ocr_page_numbers)
            ),
        )

    def _is_low_confidence(self, page: Dict[str, Any]) -> bool:
        confidence = self._ocr_confidence(page)
        return confidence is not None and confidence < self._review_confidence

    @staticmethod
    def _ocr_confidence(page: Dict[str, Any]) -> float | None:
        confidence = page.get("averageConfidence")
        if isinstance(confidence, bool) or not isinstance(confidence, Real):
            return None
        numeric_confidence = float(confidence)
        if not isfinite(numeric_confidence) or not 0.0 <= numeric_confidence <= 1.0:
            return None
        return numeric_confidence

    @staticmethod
    def _with_source(
        page: Dict[str, Any], source_method: str, fallback_index: int
    ) -> Dict[str, Any]:
        normalized_page = deepcopy(page)
        normalized_page["page"] = HybridDocumentParser._page_number(
            normalized_page, fallback_index
        )
        normalized_page["sourceMethod"] = source_method
        return normalized_page

    @staticmethod
    def _page_number(page: Dict[str, Any], fallback_index: int) -> int:
        page_number = page.get("page")
        return (
            int(page_number)
            if isinstance(page_number, int) and page_number >= 1
            else fallback_index + 1
        )
