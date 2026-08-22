"""Edge-preserving noise removal for document images."""

from __future__ import annotations

import cv2
import numpy as np


def bilateral_denoise(
    image: np.ndarray, diameter: int = 7, sigma_color: float = 50.0, sigma_space: float = 50.0
) -> np.ndarray:
    """
    Apply Bilateral Filtering to reduce noise while strictly preserving sharp text edges and diacritics.
    """
    if image is None or image.size == 0:
        return image
    return cv2.bilateralFilter(image, diameter, sigma_color, sigma_space)


def median_denoise(image: np.ndarray, ksize: int = 3) -> np.ndarray:
    """Apply Median blur to remove salt-and-pepper / speckle noise."""
    if image is None or image.size == 0:
        return image
    return cv2.medianBlur(image, ksize)
