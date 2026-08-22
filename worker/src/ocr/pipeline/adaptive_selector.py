"""Adaptive pipeline routing and image preprocessing execution."""

from __future__ import annotations

import cv2
import numpy as np

from src.ocr.analyzer.image_analyzer import QualityReport
from src.ocr.preprocessing.scaler import scale_image, fit_dimensions
from src.ocr.preprocessing.deskew import rotate_image
from src.ocr.preprocessing.perspective import rectify_perspective
from src.ocr.preprocessing.contrast import apply_clahe
from src.ocr.preprocessing.denoise import bilateral_denoise
from src.ocr.preprocessing.sharpen import unsharp_mask


class AdaptivePreprocessor:
    """Execute preprocessing based on quality analysis report and pipeline mode."""

    @staticmethod
    def preprocess(image: np.ndarray, report: QualityReport, pipeline_override: str | None = None) -> np.ndarray:
        if image is None or image.size == 0:
            return image

        pipeline = pipeline_override or report.recommended_pipeline
        processed = image.copy()

        if pipeline == "fast":
            if report.recommended_scale != 1.0:
                processed = scale_image(processed, report.recommended_scale)
            return processed

        elif pipeline == "geometric":
            if report.has_perspective and report.perspective_corners is not None:
                processed = rectify_perspective(processed, report.perspective_corners)
            if abs(report.skew_angle) >= 1.0:
                processed = rotate_image(processed, report.skew_angle)
            if report.recommended_scale != 1.0:
                processed = scale_image(processed, report.recommended_scale)
            return processed

        elif pipeline == "contrast":
            processed = apply_clahe(processed)
            if abs(report.skew_angle) >= 1.0:
                processed = rotate_image(processed, report.skew_angle)
            if report.recommended_scale != 1.0:
                processed = scale_image(processed, report.recommended_scale)
            return processed

        elif pipeline == "restoration":
            # Blurry or noisy document
            processed = bilateral_denoise(processed)
            processed = unsharp_mask(processed, amount=1.2)
            processed = apply_clahe(processed)
            if abs(report.skew_angle) >= 1.0:
                processed = rotate_image(processed, report.skew_angle)
            if report.recommended_scale != 1.0:
                processed = scale_image(processed, report.recommended_scale)
            return processed

        elif pipeline == "difficult_fallback":
            # Maximum restoration fallback
            if report.has_perspective and report.perspective_corners is not None:
                processed = rectify_perspective(processed, report.perspective_corners)
            if abs(report.skew_angle) >= 1.0:
                processed = rotate_image(processed, report.skew_angle)
            processed = bilateral_denoise(processed)
            processed = apply_clahe(processed, clip_limit=3.0)
            processed = unsharp_mask(processed, amount=1.5)
            processed = fit_dimensions(processed, min_dimension=800, max_dimension=2400)
            return processed

        # Default fallback
        return fit_dimensions(processed)
