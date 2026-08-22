"""OCR image quality analysis package."""

from src.ocr.analyzer.blur_detector import compute_blur_score, is_blurry
from src.ocr.analyzer.contrast_analyzer import analyze_contrast_and_brightness
from src.ocr.analyzer.skew_detector import detect_skew_angle
from src.ocr.analyzer.perspective_detector import detect_document_corners
from src.ocr.analyzer.image_analyzer import ImageQualityAnalyzer, QualityReport

__all__ = [
    "compute_blur_score",
    "is_blurry",
    "analyze_contrast_and_brightness",
    "detect_skew_angle",
    "detect_document_corners",
    "ImageQualityAnalyzer",
    "QualityReport",
]
