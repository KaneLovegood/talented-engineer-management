"""Generic achievement candidate extraction driven by the job's type schema."""

from __future__ import annotations

import re
from datetime import date
from typing import Any, Dict, List, Optional

from src.classifiers.achievement_type_classifier import normalize_text, phrase_similarity
from src.extractors.primitives import FieldPrimitivesExtractor


class GenericAchievementExtractor:
    @classmethod
    def extract(
        cls,
        document_text: str,
        layout: List[Dict[str, Any]],
        achievement_type: Optional[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        lines = [line.strip() for line in document_text.splitlines() if line.strip()]
        title_index = cls._title_index(lines, achievement_type)
        title = lines[title_index] if title_index is not None else None
        issuer = cls._issuer(lines, title_index)
        issued_date = cls._last_date(document_text)

        attribute_fields = [
            cls._extract_attribute(field, document_text, layout)
            for field in (achievement_type or {}).get("attributesSchema", [])
        ]
        numeric_attribute = next(
            (
                field
                for schema, field in zip(
                    (achievement_type or {}).get("attributesSchema", []),
                    attribute_fields,
                )
                if schema.get("type") == "number"
                and field.get("extractedValue") is not None
            ),
            None,
        )
        fallback_numeric = (
            None
            if numeric_attribute
            else cls._fallback_numeric(document_text, achievement_type)
        )
        numeric_value = (
            numeric_attribute.get("extractedValue")
            if numeric_attribute
            else fallback_numeric[0]
            if fallback_numeric
            else None
        )
        numeric_quality = (
            numeric_attribute.get("qualityScore", 0.0)
            if numeric_attribute
            else 0.55
            if fallback_numeric
            else 0.0
        )
        numeric_source = (
            numeric_attribute.get("provenance", [{}])[0].get("sourceText")
            if numeric_attribute
            else fallback_numeric[1]
            if fallback_numeric
            else None
        )

        return [
            cls._field("title", title, 0.75 if title else 0.0, title, layout),
            cls._field("issuer", issuer, 0.7 if issuer else 0.0, issuer, layout),
            cls._field(
                "issued_date",
                issued_date,
                0.8 if issued_date else 0.0,
                issued_date,
                layout,
            ),
            cls._field(
                "numeric_value",
                numeric_value,
                numeric_quality,
                numeric_source,
                layout,
            ),
            cls._field("text_value", None, 0.0, None, layout),
            cls._field("level", None, 0.0, None, layout),
            *attribute_fields,
        ]

    @staticmethod
    def _title_index(
        lines: List[str],
        achievement_type: Optional[Dict[str, Any]],
    ) -> Optional[int]:
        achievement_type = achievement_type or {}
        title_phrases = [
            achievement_type.get("name"),
            *(achievement_type.get("classificationAliases") or []),
        ]
        for title_phrase in title_phrases:
            normalized_phrase = normalize_text(str(title_phrase or ""))
            if not normalized_phrase:
                continue
            for index, line in enumerate(lines):
                if normalized_phrase in normalize_text(line):
                    return index
            ranked_lines = [
                (phrase_similarity(normalized_phrase, normalize_text(line)), index)
                for index, line in enumerate(lines)
            ]
            if ranked_lines:
                similarity, index = max(ranked_lines)
                if similarity >= 0.82:
                    return index
        return 0 if lines else None

    @staticmethod
    def _issuer(lines: List[str], title_index: Optional[int]) -> Optional[str]:
        if title_index is None:
            return None
        if title_index > 0:
            return lines[title_index - 1]
        return None

    @staticmethod
    def _fallback_numeric(
        document_text: str,
        achievement_type: Optional[Dict[str, Any]],
    ) -> Optional[tuple[float, str]]:
        achievement_type = achievement_type or {}
        hint_values = [
            *(achievement_type.get("classificationAliases") or []),
            *(
                field.get("label")
                for field in achievement_type.get("attributesSchema") or []
            ),
        ]
        hint_tokens = {
            token
            for value in hint_values
            for token in normalize_text(str(value or "")).split()
            if len(token) > 2
        }
        if not hint_tokens:
            return None

        ranked: List[tuple[int, float, str]] = []
        for line in document_text.splitlines():
            line_tokens = set(normalize_text(line).split())
            overlap = len(line_tokens & hint_tokens)
            if overlap == 0:
                continue
            if re.search(r"(?<!\d)(?:19|20)\d{2}(?!\d)", line):
                continue
            without_dates = re.sub(
                r"(?<!\d)(?:\d{1,4}[./-]){2}\d{1,4}(?!\d)",
                " ",
                line,
            )
            values = re.findall(r"(?<![\d.])\d+(?:[.,]\d+)?(?![\d.])", without_dates)
            for raw_value in values:
                value = float(raw_value.replace(",", "."))
                if value <= 10_000:
                    ranked.append((overlap, value, line.strip()))

        if not ranked:
            return None
        _, value, source = max(ranked, key=lambda item: (item[0], item[1]))
        return value, source

    @staticmethod
    def _last_date(document_text: str) -> Optional[str]:
        matches: List[tuple[int, int, int]] = []
        for day, month, year in re.findall(
            r"(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)",
            document_text,
        ):
            matches.append((int(year), int(month), int(day)))
        for year, month, day in re.findall(
            r"(?<!\d)(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?!\d)",
            document_text,
        ):
            matches.append((int(year), int(month), int(day)))
        for year, month, day in reversed(matches):
            try:
                return date(year, month, day).isoformat()
            except ValueError:
                continue
        return None

    @staticmethod
    def _extract_attribute(
        field: Dict[str, Any],
        document_text: str,
        layout: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        field_type = {
            "number": "decimal",
            "date": "date",
            "select": "enum",
            "text": "string",
            "textarea": "string",
        }.get(field.get("type"), "string")
        validation = (
            {"allowed_values": field.get("options") or []}
            if field_type == "enum"
            else None
        )
        return FieldPrimitivesExtractor.extract_field(
            {
                "key": field["key"],
                "type": field_type,
                "required": bool(field.get("required")),
                "strategy": "nearest_right",
                "anchors": [field.get("label") or field["key"], field["key"]],
                "validation": validation,
            },
            document_text,
            layout,
        )

    @staticmethod
    def _field(
        key: str,
        value: Any,
        quality_score: float,
        source_text: Optional[str],
        layout: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        normalized_source = normalize_text(source_text or "")
        source_page = next(
            (
                int(page.get("page") or index + 1)
                for index, page in enumerate(layout)
                if normalized_source
                and normalized_source in normalize_text(str(page.get("text") or ""))
            ),
            int(layout[0].get("page") or 1) if layout else 1,
        )
        return {
            "key": key,
            "extractedValue": value,
            "qualityScore": quality_score,
            "confidenceLevel": (
                "HIGH"
                if quality_score >= 0.9
                else "MEDIUM"
                if quality_score >= 0.75
                else "LOW"
            ),
            "provenance": [
                {
                    "sourcePage": source_page,
                    "sourceText": source_text or "",
                    "method": "LAYOUT_PRIMITIVE",
                    "primitive": "generic_document_structure",
                    "anchor": None,
                }
            ],
        }
