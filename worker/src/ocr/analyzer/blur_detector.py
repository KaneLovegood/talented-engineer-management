"""Blur detection using Laplacian variance."""

from __future__ import annotations

import cv2
import numpy as np


def compute_blur_score(image: np.ndarray) -> float:
    """
    Compute blur score using the variance of the Laplacian filter.
    Higher values indicate sharp edges, lower values indicate blur.
    Typical threshold: < 100 is blurry for standard document scans.
    """
    if image is None or image.size == 0:
        return 0.0

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    laplacian = cv2.Laplacian(gray, cv2.CV_64F)
    variance = float(laplacian.var())
    return round(variance, 2)


def is_blurry(image: np.ndarray, threshold: float = 100.0) -> bool:
    """Check if an image is considered blurry based on a threshold."""
    return compute_blur_score(image) < threshold
