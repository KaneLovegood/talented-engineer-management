"""Perspective quadrilateral contour detection for scanned or photographed documents."""

from __future__ import annotations

from typing import Optional, Tuple
import cv2
import numpy as np


def detect_document_corners(
    image: np.ndarray, min_area_ratio: float = 0.25
) -> Tuple[bool, Optional[np.ndarray]]:
    """
    Detect if the image has a prominent document quadrangle with perspective distortion.
    Returns:
        (has_perspective: bool, corners: np.ndarray of shape (4, 2) in order [TL, TR, BR, BL] or None)
    """
    if image is None or image.size == 0:
        return False, None

    h, w = image.shape[:2]
    total_area = h * w
    if total_area < 1000:
        return False, None

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edged = cv2.Canny(blurred, 50, 150)

    # Dilate edges to close gaps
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

            # Check if quadrangle significantly deviates from image rectangle
            # If corners are near the exact image border (within 2%), no perspective warping needed
            x_min, y_min = np.min(ordered_pts, axis=0)
            x_max, y_max = np.max(ordered_pts, axis=0)
            if (
                x_min < w * 0.03
                and y_min < h * 0.03
                and x_max > w * 0.97
                and y_max > h * 0.97
            ):
                return False, None

            return True, ordered_pts

    return False, None


def _order_points(pts: np.ndarray) -> np.ndarray:
    """Order coordinates in clockwise order: top-left, top-right, bottom-right, bottom-left."""
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]  # TL has smallest sum (x+y)
    rect[2] = pts[np.argmax(s)]  # BR has largest sum (x+y)

    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]  # TR has smallest difference (y-x)
    rect[3] = pts[np.argmax(diff)]  # BL has largest difference (y-x)

    return rect
