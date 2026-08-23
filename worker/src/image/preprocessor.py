"""Adaptive image preprocessing algorithms for OCR enhancement."""

from __future__ import annotations

import os
from typing import Any

import cv2
import numpy as np

from src.image.analyzer import QualityReport


def apply_clahe(
    image: np.ndarray,
    clip_limit: float | None = None,
    tile_grid_size: tuple[int, int] | None = None,
) -> np.ndarray:
    """Apply Contrast Limited Adaptive Histogram Equalization to luminance channel."""
    if image is None or image.size == 0:
        return image

    if clip_limit is None:
        clip_limit = float(os.getenv("PREPROCESSING_CLAHE_CLIP_LIMIT", "2.0"))
    if tile_grid_size is None:
        grid_dim = int(os.getenv("PREPROCESSING_CLAHE_GRID_SIZE", "8"))
        tile_grid_size = (grid_dim, grid_dim)

    if len(image.shape) == 3:
        lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
        l_channel, a_channel, b_channel = cv2.split(lab)
        clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=tile_grid_size)
        cl = clahe.apply(l_channel)
        merged = cv2.merge((cl, a_channel, b_channel))
        return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)
    else:
        clahe = cv2.createCLAHE(clipLimit=clip_limit, tileGridSize=tile_grid_size)
        return clahe.apply(image)


def bilateral_denoise(
    image: np.ndarray,
    d: int = 7,
    sigma_color: float = 50.0,
    sigma_space: float = 50.0,
) -> np.ndarray:
    """Denoise image while preserving text edges."""
    if image is None or image.size == 0:
        return image
    return cv2.bilateralFilter(image, d, sigma_color, sigma_space)


def median_denoise(image: np.ndarray, ksize: int = 3) -> np.ndarray:
    """Apply median filter to remove salt-and-pepper noise."""
    if image is None or image.size == 0:
        return image
    return cv2.medianBlur(image, ksize)


def otsu_threshold(image: np.ndarray) -> np.ndarray:
    """Apply Otsu global binarization."""
    if image is None or image.size == 0:
        return image
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    if len(image.shape) == 3:
        return cv2.cvtColor(binary, cv2.COLOR_GRAY2BGR)
    return binary


def adaptive_gaussian_threshold(
    image: np.ndarray,
    block_size: int = 21,
    c: int = 10,
) -> np.ndarray:
    """Apply Adaptive Gaussian thresholding."""
    if image is None or image.size == 0:
        return image
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    binary = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, block_size, c
    )
    if len(image.shape) == 3:
        return cv2.cvtColor(binary, cv2.COLOR_GRAY2BGR)
    return binary


def rotate_image(image: np.ndarray, angle: float) -> np.ndarray:
    """Rotate image by angle (degrees) around center without cropping."""
    if image is None or image.size == 0 or abs(angle) < 0.05:
        return image

    h, w = image.shape[:2]
    center = (w // 2, h // 2)
    m = cv2.getRotationMatrix2D(center, angle, 1.0)
    cos = np.abs(m[0, 0])
    sin = np.abs(m[0, 1])

    new_w = int((h * sin) + (w * cos))
    new_h = int((h * cos) + (w * sin))
    m[0, 2] += (new_w / 2) - center[0]
    m[1, 2] += (new_h / 2) - center[1]

    return cv2.warpAffine(
        image,
        m,
        (new_w, new_h),
        flags=cv2.INTER_LANCZOS4,
        borderMode=cv2.BORDER_REPLICATE,
    )


def rectify_perspective(image: np.ndarray, pts: np.ndarray) -> np.ndarray:
    """Warp quadrilateral corners into a bird's-eye rectangular view."""
    if image is None or image.size == 0 or pts is None or len(pts) != 4:
        return image

    (tl, tr, br, bl) = pts
    width_a = np.linalg.norm(br - bl)
    width_b = np.linalg.norm(tr - tl)
    max_width = max(int(width_a), int(width_b))

    height_a = np.linalg.norm(tr - br)
    height_b = np.linalg.norm(tl - bl)
    max_height = max(int(height_a), int(height_b))

    if max_width < 50 or max_height < 50:
        return image

    dst = np.array(
        [
            [0, 0],
            [max_width - 1, 0],
            [max_width - 1, max_height - 1],
            [0, max_height - 1],
        ],
        dtype="float32",
    )

    m = cv2.getPerspectiveTransform(pts.astype("float32"), dst)
    return cv2.warpPerspective(image, m, (max_width, max_height), flags=cv2.INTER_LANCZOS4)


def scale_image(image: np.ndarray, scale_factor: float) -> np.ndarray:
    """
    Resize image using INTER_LANCZOS4 for high-quality upscaling without blur artifacts,
    and apply subtle CLAHE contrast normalization when scaling up low-resolution text.
    """
    if image is None or image.size == 0 or scale_factor == 1.0:
        return image

    interpolation = cv2.INTER_LANCZOS4 if scale_factor > 1.0 else cv2.INTER_AREA
    scaled = cv2.resize(image, None, fx=scale_factor, fy=scale_factor, interpolation=interpolation)

    if scale_factor >= 1.5:
        scaled = apply_clahe(scaled, clip_limit=1.5, tile_grid_size=(8, 8))

    return scaled


def fit_dimensions(
    image: np.ndarray,
    min_dimension: int | None = None,
    max_dimension: int | None = None,
) -> np.ndarray:
    """Constrain image dimensions within [min_dimension, max_dimension]."""
    if image is None or image.size == 0:
        return image

    if min_dimension is None:
        min_dimension = int(os.getenv("PREPROCESSING_MIN_DIMENSION", "600"))
    if max_dimension is None:
        max_dimension = int(os.getenv("PREPROCESSING_MAX_DIMENSION", "2500"))

    h, w = image.shape[:2]
    min_dim = min(h, w)
    max_dim = max(h, w)

    if min_dim < min_dimension:
        factor = min_dimension / min_dim
        return scale_image(image, factor)
    elif max_dim > max_dimension:
        factor = max_dimension / max_dim
        return scale_image(image, factor)
    return image


def unsharp_mask(
    image: np.ndarray,
    sigma: float | None = None,
    amount: float | None = None,
    threshold: float = 0.0,
) -> np.ndarray:
    """Sharpen text contours using unsharp masking."""
    if image is None or image.size == 0:
        return image

    if sigma is None:
        sigma = float(os.getenv("PREPROCESSING_UNSHARP_SIGMA", "1.0"))
    if amount is None:
        amount = float(os.getenv("PREPROCESSING_UNSHARP_AMOUNT", "1.2"))

    blurred = cv2.GaussianBlur(image, (0, 0), sigma)
    sharpened = float(amount + 1) * image.astype(np.float64) - float(amount) * blurred.astype(
        np.float64
    )
    sharpened = np.clip(sharpened, 0, 255).astype(np.uint8)

    if threshold > 0:
        low_contrast_mask = np.absolute(image - blurred) < threshold
        np.copyto(sharpened, image, where=low_contrast_mask)
    return sharpened


def binarize_image(image: np.ndarray, method: str = "otsu") -> np.ndarray:
    """Binarize document image."""
    if image is None or image.size == 0:
        return image

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    if method == "adaptive":
        return cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 21, 10
        )
    else:
        _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        return binary


class AdaptivePreprocessor:
    """Execute preprocessing based on quality analysis report and pipeline mode."""

    @staticmethod
    def preprocess(
        image: np.ndarray,
        report: QualityReport,
        pipeline_override: str | None = None,
    ) -> np.ndarray:
        if image is None or image.size == 0:
            return image

        pipeline = pipeline_override or report.recommended_pipeline
        processed = image.copy()

        # Step 1: Rotate entire full-page image if it is oriented vertically
        if report.is_vertical:
            processed = cv2.rotate(processed, cv2.ROTATE_90_COUNTERCLOCKWISE)

        h, w = processed.shape[:2]
        # Low-resolution check: avoid denoise blurring on small text / fine diacritics
        is_low_res = min(h, w) < 900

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
            # Only apply denoise on high-resolution scans; protect fine Vietnamese diacritics on low-res
            if not is_low_res:
                processed = bilateral_denoise(processed)
            processed = unsharp_mask(processed, amount=1.2)
            processed = apply_clahe(processed)
            if abs(report.skew_angle) >= 1.0:
                processed = rotate_image(processed, report.skew_angle)
            if report.recommended_scale != 1.0:
                processed = scale_image(processed, report.recommended_scale)
            return processed

        elif pipeline == "difficult_fallback":
            if report.has_perspective and report.perspective_corners is not None:
                processed = rectify_perspective(processed, report.perspective_corners)
            if abs(report.skew_angle) >= 1.0:
                processed = rotate_image(processed, report.skew_angle)
            if not is_low_res:
                processed = bilateral_denoise(processed)
            processed = apply_clahe(processed, clip_limit=2.5)
            processed = unsharp_mask(processed, amount=1.4)
            min_d = int(os.getenv("PREPROCESSING_MIN_DIMENSION", "600"))
            max_d = int(os.getenv("PREPROCESSING_MAX_DIMENSION", "2500"))
            processed = fit_dimensions(processed, min_dimension=min_d, max_dimension=max_d)
            return processed

        return fit_dimensions(processed)


class AdaptiveOcrEngine:
    """Orchestrator for Adaptive Document OCR with quality analysis and fallbacks."""

    def __init__(
        self,
        predict_fn: Any,
        format_results_fn: Any,
        fallback_threshold: float | None = None,
        enable_adaptive: bool = True,
        enable_fallback: bool = True,
    ):
        from src.image.analyzer import ImageQualityAnalyzer

        self._predict_fn = predict_fn
        self._format_results_fn = format_results_fn
        self._analyzer = ImageQualityAnalyzer()
        self._fallback_threshold = (
            float(os.getenv("OCR_FALLBACK_THRESHOLD", "0.82"))
            if fallback_threshold is None
            else fallback_threshold
        )
        self._enable_adaptive = enable_adaptive
        self._enable_fallback = enable_fallback

    def process_image(self, image: np.ndarray) -> tuple[list[dict[str, Any]], QualityReport, float]:
        from src.domain.quality import calculate_result_quality_score
        from src.domain.text import normalize_vietnamese_text

        if image is None or image.size == 0:
            return [], self._analyzer.analyze(image), 0.0

        if not self._enable_adaptive:
            raw_results = self._predict_fn(image)
            pages = self._format_results_fn(raw_results)
            pages = self._apply_postprocess(pages, normalize_vietnamese_text)
            score = calculate_result_quality_score(pages)
            return pages, self._analyzer.analyze(image), score

        # 1. Quality Analysis
        report = self._analyzer.analyze(image)

        # 2. Primary Preprocessing
        preprocessed = AdaptivePreprocessor.preprocess(image, report)

        # 3. Primary OCR Run
        raw_results = self._predict_fn(preprocessed)
        pages = self._format_results_fn(raw_results)
        pages = self._apply_postprocess(pages, normalize_vietnamese_text)
        score = calculate_result_quality_score(pages)

        # 4. Fallback if confidence/score is low
        if self._enable_fallback and score < self._fallback_threshold:
            fallback_img = AdaptivePreprocessor.preprocess(
                image, report, pipeline_override="difficult_fallback"
            )
            fallback_raw = self._predict_fn(fallback_img)
            fallback_pages = self._format_results_fn(fallback_raw)
            fallback_pages = self._apply_postprocess(fallback_pages, normalize_vietnamese_text)
            fallback_score = calculate_result_quality_score(fallback_pages)

            if fallback_score > score:
                return fallback_pages, report, fallback_score

        return pages, report, score

    @staticmethod
    def _apply_postprocess(pages: list[dict[str, Any]], normalize_fn: Any) -> list[dict[str, Any]]:
        for page in pages:
            words = page.get("words", [])
            for word in words:
                word["text"] = normalize_fn(word.get("text", ""))
            page["text"] = normalize_fn(page.get("text", ""))
        return pages
