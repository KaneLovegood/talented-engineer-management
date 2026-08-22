"""Adaptive OCR Package for Talented Engineer Management Worker."""

from src.ocr.analyzer import ImageQualityAnalyzer, QualityReport
from src.ocr.pipeline import AdaptivePreprocessor, AdaptiveOcrEngine
from src.ocr.scoring import calculate_result_quality_score
from src.ocr.postprocess import normalize_vietnamese_text, disambiguate_numeric_field

__all__ = [
    "ImageQualityAnalyzer",
    "QualityReport",
    "AdaptivePreprocessor",
    "AdaptiveOcrEngine",
    "calculate_result_quality_score",
    "normalize_vietnamese_text",
    "disambiguate_numeric_field",
]
