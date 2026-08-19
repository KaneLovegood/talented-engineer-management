"""
Safe extraction primitives using anchors, layout distance, and regex matching.
"""
import re
import unicodedata
from datetime import date
from typing import List, Dict, Any, Optional

class FieldPrimitivesExtractor:
    @staticmethod
    def extract_field(field_def: Dict[str, Any], text_content: str, layout: List[Dict[str, Any]]) -> Dict[str, Any]:
        key = field_def["key"]
        strategy = field_def.get("strategy", "nearest_right")
        anchors = field_def.get("anchors", [])
        field_type = field_def.get("type", "string")

        extracted_val: Optional[Any] = None
        anchor_found = None

        tokens = re.findall(r"\S+", text_content)
        normalized_tokens = [FieldPrimitivesExtractor._normalize_token(token) for token in tokens]

        for anchor in anchors:
            line_candidate = FieldPrimitivesExtractor._line_value_after_anchor(
                text_content, anchor
            )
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

        # Convert/validate according to field_type
        formatted_val = FieldPrimitivesExtractor._format_value(extracted_val, field_type, field_def.get("validation"))
        quality_score = 0.95 if formatted_val is not None else 0.0
        source_page = FieldPrimitivesExtractor._source_page(
            layout, anchor_found, extracted_val
        )

        return {
            "key": key,
            "extractedValue": formatted_val,
            "qualityScore": quality_score if formatted_val is not None else 0.0,
            "confidenceLevel": "HIGH" if quality_score >= 0.90 else ("MEDIUM" if quality_score >= 0.75 else "LOW"),
            "provenance": [
                {
                    "sourcePage": source_page,
                    "sourceText": f"{anchor_found}: {extracted_val}" if anchor_found else str(extracted_val),
                    "method": "LAYOUT_PRIMITIVE",
                    "primitive": strategy,
                    "anchor": anchor_found,
                }
            ]
        }

    @staticmethod
    def _source_page(
        layout: List[Dict[str, Any]],
        anchor: Optional[str],
        extracted_value: Optional[Any],
    ) -> int:
        anchor_tokens = [
            FieldPrimitivesExtractor._normalize_token(token)
            for token in re.findall(r"\S+", anchor or "")
        ]
        value_token = FieldPrimitivesExtractor._normalize_token(
            str(extracted_value or "")
        )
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
        decomposed = unicodedata.normalize(
            "NFKD", value.replace("đ", "d").replace("Đ", "D")
        )
        without_marks = "".join(
            character
            for character in decomposed
            if not unicodedata.combining(character)
        )
        return re.sub(r"[^\w]+", "", without_marks, flags=re.UNICODE).casefold()

    @staticmethod
    def _line_value_after_anchor(text_content: str, anchor: str) -> Optional[str]:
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
    def _format_value(val: Any, field_type: str, validation: Optional[Dict[str, Any]] = None) -> Any:
        if val is None:
            return None
        raw_str = str(val).strip()
        if field_type == "decimal":
            try:
                # Handle 7.5, 7,5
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
                (int(day_first.group(3)), int(day_first.group(2)), int(day_first.group(1)))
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
