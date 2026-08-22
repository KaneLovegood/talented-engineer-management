"""Field primitives and generic achievement schema extraction."""

from __future__ import annotations

import re
import unicodedata
from datetime import date
from typing import Any

from src.domain.text import normalize_text, phrase_similarity


class FieldPrimitivesExtractor:
    """Safe field extraction using anchor scanning, layout distance, and regex matching."""

    @staticmethod
    def extract_field(
        field_def: dict[str, Any], text_content: str, layout: list[dict[str, Any]]
    ) -> dict[str, Any]:
        key = field_def["key"]
        strategy = field_def.get("strategy", "nearest_right")
        anchors = field_def.get("anchors", [])
        field_type = field_def.get("type", "string")

        extracted_val: Any | None = None
        anchor_found = None

        tokens = re.findall(r"\S+", text_content)
        normalized_tokens = [FieldPrimitivesExtractor._normalize_token(token) for token in tokens]

        for anchor in anchors:
            line_candidate = FieldPrimitivesExtractor._line_value_after_anchor(text_content, anchor)
            if (
                line_candidate is not None
                and FieldPrimitivesExtractor._format_value(
                    line_candidate, field_type, field_def.get("validation")
                )
                is not None
            ):
                anchor_found = anchor
                extracted_val = line_candidate
                break
            anchor_tokens = [
                FieldPrimitivesExtractor._normalize_token(token)
                for token in re.findall(r"\S+", anchor)
            ]
            anchor_tokens = [token for token in anchor_tokens if token]
            if not anchor_tokens:
                continue
            for start in range(len(normalized_tokens) - len(anchor_tokens) + 1):
                end = start + len(anchor_tokens)
                if normalized_tokens[start:end] != anchor_tokens:
                    continue
                anchor_found = anchor
                if end < len(tokens):
                    candidates = tokens[end : end + 6]
                    if field_type in {"decimal", "integer", "enum"}:
                        extracted_val = next(
                            (
                                candidate
                                for candidate in candidates
                                if FieldPrimitivesExtractor._format_value(
                                    candidate, field_type, field_def.get("validation")
                                )
                                is not None
                            ),
                            None,
                        )
                    else:
                        extracted_val = candidates[0].strip(" :-\t")
                break
            if anchor_found is not None:
                break

        formatted_val = FieldPrimitivesExtractor._format_value(
            extracted_val, field_type, field_def.get("validation")
        )
        quality_score = 0.95 if formatted_val is not None else 0.0
        source_page = FieldPrimitivesExtractor._source_page(layout, anchor_found, extracted_val)

        return {
            "key": key,
            "extractedValue": formatted_val,
            "qualityScore": quality_score if formatted_val is not None else 0.0,
            "confidenceLevel": "HIGH"
            if quality_score >= 0.90
            else ("MEDIUM" if quality_score >= 0.75 else "LOW"),
            "provenance": [
                {
                    "sourcePage": source_page,
                    "sourceText": f"{anchor_found}: {extracted_val}"
                    if anchor_found
                    else str(extracted_val),
                    "method": "LAYOUT_PRIMITIVE",
                    "primitive": strategy,
                    "anchor": anchor_found,
                }
            ],
        }

    @staticmethod
    def _source_page(
        layout: list[dict[str, Any]],
        anchor: str | None,
        extracted_value: Any | None,
    ) -> int:
        anchor_tokens = [
            FieldPrimitivesExtractor._normalize_token(token)
            for token in re.findall(r"\S+", anchor or "")
        ]
        value_token = FieldPrimitivesExtractor._normalize_token(str(extracted_value or ""))
        for index, page in enumerate(layout):
            page_tokens = [
                FieldPrimitivesExtractor._normalize_token(token)
                for token in re.findall(r"\S+", str(page.get("text") or ""))
            ]
            has_anchor = not anchor_tokens or any(
                page_tokens[start : start + len(anchor_tokens)] == anchor_tokens
                for start in range(len(page_tokens) - len(anchor_tokens) + 1)
            )
            has_value = not value_token or value_token in page_tokens
            if has_anchor and has_value:
                return int(page.get("page") or index + 1)
        return int(layout[0].get("page") or 1) if layout else 1

    @staticmethod
    def _normalize_token(value: str) -> str:
        decomposed = unicodedata.normalize("NFKD", value.replace("đ", "d").replace("Đ", "D"))
        without_marks = "".join(
            character for character in decomposed if not unicodedata.combining(character)
        )
        return re.sub(r"[^\w]+", "", without_marks, flags=re.UNICODE).casefold()

    @staticmethod
    def _line_value_after_anchor(text_content: str, anchor: str) -> str | None:
        lines = text_content.splitlines()
        normalized_anchor = anchor.casefold()
        for index, line in enumerate(lines):
            position = line.casefold().find(normalized_anchor)
            if position < 0:
                continue
            value = line[position + len(anchor) :].strip(" :-\t")
            if value:
                return value
            for following in lines[index + 1 :]:
                value = following.strip(" :-\t")
                if value:
                    return value
        return None

    @staticmethod
    def _format_value(val: Any, field_type: str, validation: dict[str, Any] | None = None) -> Any:
        if val is None:
            return None
        raw_str = str(val).strip()
        if field_type == "decimal":
            try:
                clean_str = raw_str.replace(",", ".")
                match = re.search(r"\d+(\.\d+)?", clean_str)
                if match:
                    num = float(match.group(0))
                    if validation:
                        if "min" in validation and num < validation["min"]:
                            return None
                        if "max" in validation and num > validation["max"]:
                            return None
                    return num
            except ValueError:
                return None
            return None
        elif field_type == "integer":
            try:
                match = re.search(r"\d+", raw_str)
                if match:
                    num = int(match.group(0))
                    if validation:
                        if "min" in validation and num < validation["min"]:
                            return None
                        if "max" in validation and num > validation["max"]:
                            return None
                    return num
            except ValueError:
                return None
            return None
        elif field_type == "enum":
            allowed_values = (validation or {}).get("allowed_values", [])
            if not allowed_values:
                return raw_str
            for allowed_value in allowed_values:
                if raw_str.casefold() == str(allowed_value).casefold():
                    return allowed_value
            return None
        elif field_type == "date":
            day_first = re.search(
                r"(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?!\d)",
                raw_str,
            )
            year_first = re.search(
                r"(?<!\d)(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?!\d)",
                raw_str,
            )
            parts = (
                (
                    int(day_first.group(3)),
                    int(day_first.group(2)),
                    int(day_first.group(1)),
                )
                if day_first
                else (
                    (
                        int(year_first.group(1)),
                        int(year_first.group(2)),
                        int(year_first.group(3)),
                    )
                    if year_first
                    else None
                )
            )
            if parts:
                try:
                    return date(*parts).isoformat()
                except ValueError:
                    return None
            return None
        return raw_str


class GenericAchievementExtractor:
    """Extract metadata when no fully-matching document definition is found."""

    @classmethod
    def extract(
        cls,
        document_text: str,
        layout: list[dict[str, Any]],
        achievement_type: dict[str, Any] | None,
    ) -> list[dict[str, Any]]:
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
                if schema.get("type") == "number" and field.get("extractedValue") is not None
            ),
            None,
        )
        fallback_numeric = (
            None if numeric_attribute else cls._fallback_numeric(document_text, achievement_type)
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
        lines: list[str],
        achievement_type: dict[str, Any] | None,
    ) -> int | None:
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
    def _issuer(lines: list[str], title_index: int | None) -> str | None:
        if title_index is None:
            return None
        if title_index > 0:
            return lines[title_index - 1]
        return None

    @staticmethod
    def _fallback_numeric(
        document_text: str,
        achievement_type: dict[str, Any] | None,
    ) -> tuple[float, str] | None:
        achievement_type = achievement_type or {}
        hint_values = [
            *(achievement_type.get("classificationAliases") or []),
            *(field.get("label") for field in achievement_type.get("attributesSchema") or []),
        ]
        hint_tokens = {
            token
            for value in hint_values
            for token in normalize_text(str(value or "")).split()
            if len(token) > 2
        }
        if not hint_tokens:
            return None

        ranked: list[tuple[int, float, str]] = []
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
    def _last_date(document_text: str) -> str | None:
        matches: list[tuple[int, int, int]] = []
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
        field: dict[str, Any],
        document_text: str,
        layout: list[dict[str, Any]],
    ) -> dict[str, Any]:
        field_type = {
            "number": "decimal",
            "date": "date",
            "select": "enum",
            "text": "string",
            "textarea": "string",
        }.get(field.get("type"), "string")
        validation = (
            {"allowed_values": field.get("options") or []} if field_type == "enum" else None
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
        source_text: str | None,
        layout: list[dict[str, Any]],
    ) -> dict[str, Any]:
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
                "HIGH" if quality_score >= 0.9 else "MEDIUM" if quality_score >= 0.75 else "LOW"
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
