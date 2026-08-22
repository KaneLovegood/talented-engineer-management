"""Quality evaluation for native digital text and multi-factor confidence scoring."""

from __future__ import annotations

import re
from typing import Any


class DigitalQualityEvaluator:
    """Evaluates whether a PDF page has a reliable native digital text layer."""

    @staticmethod
    def evaluate_page_text(page_text: str) -> dict[str, Any]:
        if not page_text or not page_text.strip():
            return {
                "is_digital": False,
                "confidence": 0.0,
                "reason": "EMPTY_TEXT_LAYER",
            }

        raw_len = len(page_text.strip())
        alpha_count = sum(1 for c in page_text if c.isalnum() or c.isspace() or c in ".,:-()/")
        quality_ratio = alpha_count / max(raw_len, 1)

        is_digital = raw_len >= 50 and quality_ratio >= 0.75
        return {
            "is_digital": is_digital,
            "confidence": round(quality_ratio, 2),
            "char_count": raw_len,
            "reason": "OK" if is_digital else "LOW_QUALITY_TEXT_LAYER",
        }


class MultiFactorQualityCalculator:
    """Multi-factor Quality Score Calculator & Critical Gate Evaluator."""

    @staticmethod
    def calculate_overall(fields: list[dict[str, Any]]) -> float:
        if not fields:
            return 0.0
        scores = [f.get("qualityScore", 0.0) for f in fields]
        return round(sum(scores) / len(scores), 2)

    @staticmethod
    def passes_critical_gates(fields: list[dict[str, Any]], required_fields: list[str]) -> bool:
        field_map = {f["key"]: f for f in fields}
        for req in required_fields:
            item = field_map.get(req)
            if (
                not item
                or item.get("extractedValue") is None
                or item.get("qualityScore", 0.0) < 0.85
            ):
                return False
        return True


VIETNAMESE_PATTERN = re.compile(
    r"[a-zA-Z0-9àÀảẢãÃáÁạẠăĂằẰẳẲẵẴắẮặẶâÂầẦẩẨẫẪấẤậẬeEèÈẻẺẽẼéÉẹẸêÊềỀểỂễỄếẾệỆ"
    r"iIìÌỉỈĩĨíÍịỊoOòÒỏỎõÕóÓọỌôÔồỒổỔỗỖốỐộỘơƠờỜởỞỡỠớỚợỢuUùÙủỦũŨúÚụỤưƯừỪửỬữỮứỨựỰyYỳỲỷỶỹỸýÝỵỴ\s\.,;:!?\-\(\)/%]+"
)


def calculate_result_quality_score(
    pages: list[dict[str, Any]],
    raw_texts: list[str] | None = None,
) -> float:
    """
    Calculate composite quality score (0.0 to 1.0) for an OCR run:
    - 50%: Average OCR confidence
    - 20%: Character validity ratio
    - 15%: Word density / coverage
    - 15%: Geometric bounding box regularity
    """
    if not pages:
        return 0.0

    all_confidences: list[float] = []
    total_chars = 0
    valid_chars = 0
    valid_boxes = 0
    total_boxes = 0

    for page in pages:
        words = page.get("words", [])
        for word in words:
            text = word.get("text", "").strip()
            conf = word.get("confidence")
            if conf is not None:
                all_confidences.append(float(conf))

            if text:
                total_chars += len(text)
                clean_matched = VIETNAMESE_PATTERN.findall(text)
                valid_chars += sum(len(m) for m in clean_matched)

            total_boxes += 1
            bbox = word.get("bbox")
            if bbox and isinstance(bbox, dict):
                ymin = bbox.get("ymin", 0.0)
                ymax = bbox.get("ymax", 0.0)
                xmin = bbox.get("xmin", 0.0)
                xmax = bbox.get("xmax", 0.0)
                if 0.0 <= xmin <= xmax <= 1.0 and 0.0 <= ymin <= ymax <= 1.0:
                    valid_boxes += 1

    avg_conf = (sum(all_confidences) / len(all_confidences)) if all_confidences else 0.0
    char_ratio = (valid_chars / total_chars) if total_chars > 0 else 0.0
    box_ratio = (valid_boxes / total_boxes) if total_boxes > 0 else 1.0
    density_factor = 1.0 if total_chars >= 10 else (total_chars / 10.0)

    final_score = (
        (avg_conf * 0.50) + (char_ratio * 0.20) + (box_ratio * 0.15) + (density_factor * 0.15)
    )
    return round(max(0.0, min(1.0, final_score)), 4)
