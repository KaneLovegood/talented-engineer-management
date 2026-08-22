"""Unsharp masking and sharpening for blurry document text."""

from __future__ import annotations

import cv2
import numpy as np


def unsharp_mask(
    image: np.ndarray,
    kernel_size: tuple[int, int] = (5, 5),
    sigma: float = 1.0,
    amount: float = 1.2,
    threshold: int = 0,
) -> np.ndarray:
    """
    Unsharp masking sharpens edges without adding high-frequency noise artifacts.
    amount: strength of sharpening (typically 1.0 to 1.5).
    """
    if image is None or image.size == 0:
        return image

    blurred = cv2.GaussianBlur(image, kernel_size, sigma)
    sharpened = float(amount + 1) * image.astype(np.float32) - float(amount) * blurred.astype(np.float32)
    sharpened = np.clip(sharpened, 0, 255).astype(np.uint8)

    if threshold > 0:
        low_contrast_mask = np.abs(image.astype(np.int32) - blurred.astype(np.int32)) < threshold
        np.copyto(sharpened, image, where=low_contrast_mask)

    return sharpened
