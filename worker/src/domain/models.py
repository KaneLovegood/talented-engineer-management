"""Core Domain Models and Entities for Document Extraction."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class ParsedDocument:
    """Document parsed into native and OCR pages."""

    pages_layout: list[dict[str, Any]]
    ocr_pages_layout: list[dict[str, Any]]
    warnings: list[str]
    ocr_page_numbers: frozenset[int]
    low_confidence_ocr_page_numbers: frozenset[int]
    requires_review: bool

    @property
    def full_text(self) -> str:
        return "\n".join(str(page.get("text") or "") for page in self.pages_layout)


@dataclass
class FieldProvenance:
    source_page: int = 1
    source_text: str = ""
    method: str = "LAYOUT_PRIMITIVE"
    primitive: str = "nearest_right"
    anchor: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "sourcePage": self.source_page,
            "sourceText": self.source_text,
            "method": self.method,
            "primitive": self.primitive,
            "anchor": self.anchor,
        }


@dataclass
class ExtractedField:
    key: str
    extracted_value: Any = None
    quality_score: float = 0.0
    confidence_level: str = "LOW"
    required: bool = False
    provenance: list[FieldProvenance] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        res = {
            "key": self.key,
            "extractedValue": self.extracted_value,
            "qualityScore": self.quality_score,
            "confidenceLevel": self.confidence_level,
            "provenance": [
                p.to_dict() if isinstance(p, FieldProvenance) else p for p in self.provenance
            ],
        }
        if self.required:
            res["required"] = True
        return res
