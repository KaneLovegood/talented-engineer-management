"""Document skew angle detection."""

from __future__ import annotations

import cv2
import numpy as np


def detect_skew_angle(image: np.ndarray, min_angle_threshold: float = 1.0) -> float:
    """
    Estimate skew angle in degrees using thresholding and minAreaRect on text contours.
    Returns estimated angle (degrees). Returns 0.0 if abs(angle) < min_angle_threshold.
    """
    if image is None or image.size == 0:
        return 0.0

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image

    # Threshold inverted image so text is white
    thresh = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 15, 8
    )

    # Use morphological dilation to connect text horizontally into text lines
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (30, 3))
    dilated = cv2.dilate(thresh, kernel, iterations=2)

    # Find text coordinates
    coords = np.column_stack(np.where(dilated > 0))
    if len(coords) < 50:
        return 0.0

    # minAreaRect returns ((center_x, center_y), (width, height), angle)
    rect = cv2.minAreaRect(coords)
    angle = rect[-1]

    # Normalize angle to range [-45, 45]
    if angle < -45:
        angle = -(90 + angle)
    elif angle > 45:
        angle = 90 - angle

    angle = round(float(angle), 2)

    if abs(angle) < min_angle_threshold:
        return 0.0

    return angle
