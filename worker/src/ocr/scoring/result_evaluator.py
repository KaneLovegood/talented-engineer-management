"""Multi-factor OCR Result Scorer for pipeline comparison and fallback selection."""

from __future__ import annotations

import re
from typing import Any, Dict, List


VIETNAMESE_PATTERN = re.compile(
    r"[a-zA-Z0-9àÀảẢãÃáÁạẠăĂằẰẳẲẵẴắẮặẶâÂầẦẩẨẫẪấẤậẬeEèÈẻẺẽẼéÉẹẸêÊềỀểỂễỄếẾệỆ"
    r"iIìÌỉỈĩĨíÍịỊoOòÒỏỎõÕóÓọỌôÔồỒổỔỗỖốỐộỘơƠờỜởỞỡỠớỚợỢuUùÙủỦũŨúÚụỤưƯừỪửỬữỮứỨựỰyYỳỲỷỶỹỸýÝỵỴ\s\.,;:!?\-\(\)/%]+"
)


def calculate_result_quality_score(
    pages: List[Dict[str, Any]],
    raw_texts: List[str] | None = None,
) -> float:
    """
    Calculate composite quality score (0.0 to 1.0) for an OCR run:
    - 50%: Average OCR confidence
    - 20%: Character validity ratio (ratio of clean Vietnamese/Latin/Numeric chars)
    - 15%: Word density / coverage (non-empty meaningful text)
    - 15%: Geometric bounding box regularity
    """
    if not pages:
        return 0.0

    all_confidences: List[float] = []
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
                # Valid normalized box check
                if 0.0 <= xmin <= xmax <= 1.0 and 0.0 <= ymin <= ymax <= 1.0:
                    valid_boxes += 1

    # 1. Confidence score (0.0 to 1.0)
    avg_conf = (sum(all_confidences) / len(all_confidences)) if all_confidences else 0.0

    # 2. Character validity ratio (0.0 to 1.0)
    char_ratio = (valid_chars / total_chars) if total_chars > 0 else 0.0

    # 3. Box regularity (0.0 to 1.0)
    box_ratio = (valid_boxes / total_boxes) if total_boxes > 0 else 1.0

    # 4. Text density factor (penalize completely empty results)
    density_factor = 1.0 if total_chars >= 10 else (total_chars / 10.0)

    final_score = (
        (avg_conf * 0.50)
        + (char_ratio * 0.20)
        + (box_ratio * 0.15)
        + (density_factor * 0.15)
    )

    return round(max(0.0, min(1.0, final_score)), 4)
