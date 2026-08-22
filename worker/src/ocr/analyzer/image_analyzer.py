"""Composite Image Quality Analyzer for Adaptive OCR Routing."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional
import numpy as np

from src.ocr.analyzer.blur_detector import compute_blur_score, is_blurry
from src.ocr.analyzer.contrast_analyzer import analyze_contrast_and_brightness
from src.ocr.analyzer.skew_detector import detect_skew_angle
from src.ocr.analyzer.perspective_detector import detect_document_corners


@dataclass
class QualityReport:
    width: int
    height: int
    blur_score: float
    is_blurry: bool
    contrast_score: float
    brightness: float
    is_low_contrast: bool
    skew_angle: float
    has_perspective: bool
    perspective_corners: Optional[np.ndarray] = None
    recommended_scale: float = 1.0
    recommended_pipeline: str = "fast"
    recommended_steps: List[str] = field(default_factory=list)


class ImageQualityAnalyzer:
    """Analyze document image characteristics and recommend optimal preprocessing pipeline."""

    def __init__(
        self,
        blur_threshold: float = 100.0,
        min_skew_angle: float = 1.0,
    ):
        self.blur_threshold = blur_threshold
        self.min_skew_angle = min_skew_angle

    def analyze(self, image: np.ndarray) -> QualityReport:
        if image is None or image.size == 0:
            return QualityReport(
                width=0,
                height=0,
                blur_score=0.0,
                is_blurry=True,
                contrast_score=0.0,
                brightness=0.0,
                is_low_contrast=True,
                skew_angle=0.0,
                has_perspective=False,
                recommended_scale=1.0,
                recommended_pipeline="fast",
                recommended_steps=[],
            )

        h, w = image.shape[:2]

        # 1. Blur evaluation
        blur_score = compute_blur_score(image)
        blurry = blur_score < self.blur_threshold

        # 2. Contrast & brightness
        contrast_score, brightness, low_contrast = analyze_contrast_and_brightness(image)

        # 3. Skew detection
        skew_angle = detect_skew_angle(image, min_angle_threshold=self.min_skew_angle)

        # 4. Perspective detection
        has_perspective, corners = detect_document_corners(image)

        # 5. Dynamic scale recommendation based on resolution
        min_dim = min(h, w)
        if min_dim < 600:
            recommended_scale = 2.0
        elif min_dim < 1000:
            recommended_scale = 1.5
        elif min_dim > 2800:
            recommended_scale = 0.75
        else:
            recommended_scale = 1.0

        # 6. Pipeline & Steps determination
        steps: List[str] = []
        if recommended_scale != 1.0:
            steps.append("scale")
        if has_perspective:
            steps.append("perspective")
        if abs(skew_angle) >= self.min_skew_angle:
            steps.append("deskew")
        if low_contrast:
            steps.append("clahe")
        if blurry:
            steps.append("unsharp_mask")

        if has_perspective or abs(skew_angle) >= self.min_skew_angle:
            pipeline_name = "geometric"
        elif low_contrast:
            pipeline_name = "contrast"
        elif blurry:
            pipeline_name = "restoration"
        else:
            pipeline_name = "fast"

        return QualityReport(
            width=w,
            height=h,
            blur_score=blur_score,
            is_blurry=blurry,
            contrast_score=contrast_score,
            brightness=brightness,
            is_low_contrast=low_contrast,
            skew_angle=skew_angle,
            has_perspective=has_perspective,
            perspective_corners=corners,
            recommended_scale=recommended_scale,
            recommended_pipeline=pipeline_name,
            recommended_steps=steps,
        )
