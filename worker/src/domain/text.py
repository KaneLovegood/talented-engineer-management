"""Vietnamese diacritics preservation, text normalization, and string distance matching."""

from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher
from typing import Any


def normalize_vietnamese_text(text: str) -> str:
    """
    Clean and normalize Vietnamese text extracted from OCR.
    - Normalizes Unicode to standard NFC form.
    - Collapses multiple horizontal whitespaces.
    - Normalizes punctuation spacing.
    - Preserves newlines while cleaning each line.
    """
    if not text:
        return ""

    normalized = unicodedata.normalize("NFC", text)
    lines = normalized.split("\n")
    cleaned_lines = []

    for line in lines:
        cleaned = re.sub(r"[ \t]+", " ", line).strip()
        cleaned = re.sub(r"\s+([,.:;!?\)\]\}])", r"\1", cleaned)
        cleaned = re.sub(r"([\(\[\{])\s+", r"\1", cleaned)
        cleaned_lines.append(cleaned)

    return "\n".join(cleaned_lines).strip()


def normalize_text(value: str) -> str:
    """
    Canonical unaccented lower-case alphanumeric normalization for classification matching.
    """
    if not value:
        return ""
    decomposed = unicodedata.normalize("NFKD", str(value).replace("đ", "d").replace("Đ", "D"))
    without_marks = "".join(
        character for character in decomposed if not unicodedata.combining(character)
    )
    return " ".join(re.findall(r"[a-z0-9]+", without_marks.casefold()))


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
    """Replace commonly misidentified OCR letters with digits in numeric-only strings."""
    if not text or not isinstance(text, str):
        return str(text or "")

    result = []
    for char in text:
        result.append(_NUMERIC_HOMOGLYPHS.get(char, char))
    return "".join(result)


def correct_field_by_context(field_key: str, value: Any) -> Any:
    """Apply domain/context-specific corrections to recognized field values."""
    if value is None:
        return None

    str_value = str(value).strip()
    key_lower = field_key.lower()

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


def phrase_similarity(normalized_phrase: str, normalized_text: str) -> float:
    """Compare a configured phrase with similarly sized OCR token windows."""
    phrase_tokens = normalized_phrase.split()
    text_tokens = normalized_text.split()
    if not phrase_tokens or not text_tokens:
        return 0.0
    if normalized_phrase in normalized_text:
        return 1.0

    best = 0.0
    target_size = len(phrase_tokens)
    for window_size in range(max(1, target_size - 1), target_size + 2):
        for start in range(max(0, len(text_tokens) - window_size + 1)):
            window = " ".join(text_tokens[start : start + window_size])
            best = max(best, SequenceMatcher(None, normalized_phrase, window).ratio())
    return best
