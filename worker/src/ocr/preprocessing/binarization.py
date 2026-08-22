"""Document image binarization methods."""

from __future__ import annotations

import cv2
import numpy as np


def otsu_threshold(image: np.ndarray) -> np.ndarray:
    """Apply Otsu global thresholding."""
    if image is None or image.size == 0:
        return image
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return cv2.cvtColor(binary, cv2.COLOR_GRAY2BGR)


def adaptive_gaussian_threshold(
    image: np.ndarray, block_size: int = 21, c: int = 10
) -> np.ndarray:
    """Apply Adaptive Gaussian thresholding for non-uniform background illumination."""
    if image is None or image.size == 0:
        return image
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    binary = cv2.adaptiveThreshold(
        gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, block_size, c
    )
    return cv2.cvtColor(binary, cv2.COLOR_GRAY2BGR)
