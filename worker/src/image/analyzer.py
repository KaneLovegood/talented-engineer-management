"""Document image quality analysis: blur, contrast, skew, and perspective detection."""

from __future__ import annotations

import os
from dataclasses import dataclass, field

import cv2
import numpy as np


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
    is_vertical: bool = False
    perspective_corners: np.ndarray | None = None
    recommended_scale: float = 1.0
    recommended_pipeline: str = "fast"
    recommended_steps: list[str] = field(default_factory=list)


def compute_blur_score(image: np.ndarray) -> float:
    """Compute blur score using variance of Laplacian filter (<100 is blurry)."""
    if image is None or image.size == 0:
        return 0.0
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    laplacian = cv2.Laplacian(gray, cv2.CV_64F)
    return round(float(laplacian.var()), 2)


def is_blurry(image: np.ndarray, threshold: float | None = None) -> bool:
    if threshold is None:
        threshold = float(os.getenv("PREPROCESSING_BLUR_THRESHOLD", "100.0"))
    return compute_blur_score(image) < threshold


def analyze_contrast_and_brightness(
    image: np.ndarray,
    low_std_threshold: float | None = None,
    min_brightness: float | None = None,
    max_brightness: float | None = None,
) -> tuple[float, float, bool]:
    """
    Returns:
        (contrast_score [0.0..1.0], mean_brightness [0..255], is_low_contrast [bool])
    """
    if image is None or image.size == 0:
        return 0.0, 0.0, True

    if low_std_threshold is None:
        low_std_threshold = float(os.getenv("PREPROCESSING_CONTRAST_LOW_STD", "35.0"))
    if min_brightness is None:
        min_brightness = float(os.getenv("PREPROCESSING_BRIGHTNESS_MIN", "60.0"))
    if max_brightness is None:
        max_brightness = float(os.getenv("PREPROCESSING_BRIGHTNESS_MAX", "240.0"))

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    mean_val = float(np.mean(gray))
    std_val = float(np.std(gray))

    contrast_score = round(min(1.0, std_val / 128.0), 3)
    mean_brightness = round(mean_val, 1)
    is_low_contrast = (
        (std_val < low_std_threshold) or (mean_val < min_brightness) or (mean_val > max_brightness)
    )
    return contrast_score, mean_brightness, is_low_contrast


def detect_skew_angle(image: np.ndarray, min_angle_threshold: float | None = None) -> float:
    """Estimate document text skew angle in degrees using minAreaRect on dilated text contours."""
    if image is None or image.size == 0:
        return 0.0

    if min_angle_threshold is None:
        min_angle_threshold = float(os.getenv("PREPROCESSING_MIN_SKEW_ANGLE", "1.0"))

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    thresh = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 15, 8
    )

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (30, 3))
    dilated = cv2.dilate(thresh, kernel, iterations=2)

    coords = np.column_stack(np.where(dilated > 0))
    if len(coords) < 50:
        return 0.0

    rect = cv2.minAreaRect(coords)
    angle = rect[-1]

    if angle < -45:
        angle = -(90 + angle)
    elif angle > 45:
        angle = 90 - angle

    angle = round(float(angle), 2)
    return 0.0 if abs(angle) < min_angle_threshold else angle


def _order_points(pts: np.ndarray) -> np.ndarray:
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]
    rect[2] = pts[np.argmax(s)]

    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]
    rect[3] = pts[np.argmax(diff)]
    return rect


def detect_document_corners(
    image: np.ndarray, min_area_ratio: float | None = None
) -> tuple[bool, np.ndarray | None]:
    """Detect prominent quadrilateral document contour with perspective distortion."""
    if image is None or image.size == 0:
        return False, None

    enable_perspective = os.getenv("PREPROCESSING_ENABLE_PERSPECTIVE", "false").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    if not enable_perspective and min_area_ratio is None:
        return False, None

    if min_area_ratio is None:
        min_area_ratio = float(os.getenv("PREPROCESSING_PERSPECTIVE_MIN_AREA_RATIO", "0.80"))

    h, w = image.shape[:2]
    total_area = h * w
    if total_area < 1000:
        return False, None

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edged = cv2.Canny(blurred, 50, 150)

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    dilated = cv2.dilate(edged, kernel, iterations=1)

    contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)

    for contour in contours[:5]:
        area = cv2.contourArea(contour)
        if area < total_area * min_area_ratio:
            continue

        peri = cv2.arcLength(contour, True)
        approx = cv2.approxPolyDP(contour, 0.02 * peri, True)

        if len(approx) == 4 and cv2.isContourConvex(approx):
            pts = approx.reshape(4, 2)
            ordered_pts = _order_points(pts)

            x_min, y_min = np.min(ordered_pts, axis=0)
            x_max, y_max = np.max(ordered_pts, axis=0)
            if x_min < w * 0.03 and y_min < h * 0.03 and x_max > w * 0.97 and y_max > h * 0.97:
                return False, None

            return True, ordered_pts

    return False, None


def is_vertical_document_page(image: np.ndarray) -> bool:
    """
    Detect if the whole document page is rotated vertically (Sideways / Vertical text lines).
    Compares projection variance along horizontal vs vertical axes.
    If vertical projection variance is significantly higher than horizontal (v_var > h_var * 2.0),
    the page is rotated 90 degrees and needs page-level rotation to become horizontal.
    """
    if image is None or image.size == 0:
        return False

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    h, w = gray.shape[:2]
    if max(h, w) > 1000:
        scale = 1000.0 / max(h, w)
        gray = cv2.resize(gray, (0, 0), fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    h_sums = np.sum(binary > 0, axis=1)
    v_sums = np.sum(binary > 0, axis=0)

    h_var = float(np.var(h_sums))
    v_var = float(np.var(v_sums))

    return v_var > (h_var * 2.0)


class ImageQualityAnalyzer:
    """Analyze document image characteristics and recommend optimal preprocessing pipeline."""

    def __init__(
        self,
        blur_threshold: float | None = None,
        min_skew_angle: float | None = None,
        min_dimension: int | None = None,
        max_dimension: int | None = None,
    ):
        self.blur_threshold = (
            float(os.getenv("PREPROCESSING_BLUR_THRESHOLD", "100.0"))
            if blur_threshold is None
            else blur_threshold
        )
        self.min_skew_angle = (
            float(os.getenv("PREPROCESSING_MIN_SKEW_ANGLE", "1.0"))
            if min_skew_angle is None
            else min_skew_angle
        )
        self.min_dimension = (
            int(os.getenv("PREPROCESSING_MIN_DIMENSION", "600"))
            if min_dimension is None
            else min_dimension
        )
        self.max_dimension = (
            int(os.getenv("PREPROCESSING_MAX_DIMENSION", "2500"))
            if max_dimension is None
            else max_dimension
        )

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
                is_vertical=False,
                recommended_scale=1.0,
                recommended_pipeline="fast",
                recommended_steps=[],
            )

        h, w = image.shape[:2]

        blur_score = compute_blur_score(image)
        blurry = blur_score < self.blur_threshold
        contrast_score, brightness, low_contrast = analyze_contrast_and_brightness(image)
        skew_angle = detect_skew_angle(image, min_angle_threshold=self.min_skew_angle)
        has_perspective, corners = detect_document_corners(image)
        is_vertical = is_vertical_document_page(image)

        min_dim = min(h, w)
        if min_dim < self.min_dimension:
            recommended_scale = 2.0
        elif min_dim < int(self.min_dimension * 1.66):
            recommended_scale = 1.5
        elif min_dim > int(self.max_dimension * 1.12):
            recommended_scale = 0.75
        else:
            recommended_scale = 1.0

        steps: list[str] = []
        if is_vertical:
            steps.append("rotate_page_horizontal")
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

        if is_vertical or has_perspective or abs(skew_angle) >= self.min_skew_angle:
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
            is_vertical=is_vertical,
            perspective_corners=corners,
            recommended_scale=recommended_scale,
            recommended_pipeline=pipeline_name,
            recommended_steps=steps,
        )
