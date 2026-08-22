"""Vietnamese text normalization and diacritics preservation for OCR outputs."""

from __future__ import annotations

import re
import unicodedata


def normalize_vietnamese_text(text: str) -> str:
    """
    Clean and normalize Vietnamese text extracted from OCR.
    - Normalizes Unicode to NFC form.
    - Collapses duplicate spaces.
    - Normalizes punctuation spacing (removes space before punctuation, ensures clean spacing).
    - Preserves newlines while cleaning each line.
    """
    if not text:
        return ""

    # Normalize unicode to NFC
    normalized = unicodedata.normalize("NFC", text)

    lines = normalized.split("\n")
    cleaned_lines = []

    for line in lines:
        # Collapse multiple horizontal whitespaces
        cleaned = re.sub(r"[ \t]+", " ", line).strip()

        # Remove spaces before standard punctuation: , . ! ? ; : ) ] }
        cleaned = re.sub(r"\s+([,.:;!?\)\]\}])", r"\1", cleaned)

        # Remove spaces after opening brackets: ( [ {
        cleaned = re.sub(r"([\(\[\{])\s+", r"\1", cleaned)

        cleaned_lines.append(cleaned)

    # Rejoin lines, removing redundant blank lines at the ends
    result = "\n".join(cleaned_lines).strip()
    return result
