"""Contextual correction and character disambiguation for structured fields."""

from __future__ import annotations

import re
from typing import Any


_NUMERIC_HOMOGLYPHS = {
    "O": "0",
    "o": "0",
    "D": "0",
    "I": "1",
    "l": "1",
    "|": "1",
    "!": "1",
    "Z": "2",
    "z": "2",
    "E": "3",
    "A": "4",
    "S": "5",
    "s": "5",
    "G": "6",
    "b": "6",
    "B": "8",
    "q": "9",
    "g": "9",
}


def disambiguate_numeric_field(text: str) -> str:
    """
    Replace commonly misidentified OCR letters with digits in numeric-only strings.
    E.g. '2O24' -> '2024', 'OI23456789OI' -> '012345678901', '8.O' -> '8.0'
    """
    if not text or not isinstance(text, str):
        return str(text or "")

    result = []
    for char in text:
        if char in _NUMERIC_HOMOGLYPHS:
            result.append(_NUMERIC_HOMOGLYPHS[char])
        else:
            result.append(char)
    return "".join(result)


def correct_field_by_context(field_key: str, value: Any) -> Any:
    """
    Apply domain/context-specific corrections to recognized field values.
    """
    if value is None:
        return None

    str_value = str(value).strip()
    key_lower = field_key.lower()

    # Numeric fields (ID, phone, year, scores, dates)
    numeric_keys = {
        "citizen_id",
        "cccd",
        "cmnd",
        "student_id",
        "mssv",
        "phone",
        "phone_number",
        "gpa",
        "score",
        "year",
        "issue_date",
        "decision_number",
    }

    if any(k in key_lower for k in numeric_keys):
        return disambiguate_numeric_field(str_value)

    return str_value
