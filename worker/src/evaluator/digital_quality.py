"""
Evaluates whether a PDF page has a reliable native digital text layer.
"""
from typing import Dict, Any

class DigitalQualityEvaluator:
    @staticmethod
    def evaluate_page_text(page_text: str) -> Dict[str, Any]:
        if not page_text or not page_text.strip():
            return {
                "is_digital": False,
                "confidence": 0.0,
                "reason": "EMPTY_TEXT_LAYER"
            }
        
        raw_len = len(page_text.strip())
        alpha_count = sum(1 for c in page_text if c.isalnum() or c.isspace() or c in '.,:-()/')
        quality_ratio = alpha_count / max(raw_len, 1)
        
        is_digital = raw_len >= 50 and quality_ratio >= 0.75
        return {
            "is_digital": is_digital,
            "confidence": round(quality_ratio, 2),
            "char_count": raw_len,
            "reason": "OK" if is_digital else "LOW_QUALITY_TEXT_LAYER"
        }
