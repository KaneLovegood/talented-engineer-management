"""Image scaling and resolution enhancement for OCR."""

from __future__ import annotations

import cv2
import numpy as np


def scale_image(image: np.ndarray, scale_factor: float) -> np.ndarray:
    """
    Scale image with interpolation suited for text sharpness.
    Uses INTER_CUBIC / INTER_LANCZOS4 for upscaling, INTER_AREA for downscaling.
    """
    if image is None or image.size == 0 or scale_factor == 1.0:
        return image

    h, w = image.shape[:2]
    new_w = max(1, int(round(w * scale_factor)))
    new_h = max(1, int(round(h * scale_factor)))

    interpolation = cv2.INTER_CUBIC if scale_factor > 1.0 else cv2.INTER_AREA
    return cv2.resize(image, (new_w, new_h), interpolation=interpolation)


def fit_dimensions(
    image: np.ndarray,
    min_dimension: int = 600,
    max_dimension: int = 2400,
) -> np.ndarray:
    """Ensure image dimensions fall within optimal range for PP-OCR."""
    if image is None or image.size == 0:
        return image

    h, w = image.shape[:2]
    min_side = min(h, w)
    max_side = max(h, w)

    if min_side < min_dimension:
        factor = min_dimension / min_side
        return scale_image(image, factor)
    elif max_side > max_dimension:
        factor = max_dimension / max_side
        return scale_image(image, factor)

    return image
