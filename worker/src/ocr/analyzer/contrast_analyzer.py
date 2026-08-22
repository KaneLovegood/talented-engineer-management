"""Contrast and brightness analyzer for document images."""

from __future__ import annotations

import cv2
import numpy as np
from typing import Tuple


def analyze_contrast_and_brightness(image: np.ndarray) -> Tuple[float, float, bool]:
    """
    Analyze image contrast and brightness.
    Returns:
        (contrast_score [0.0 - 1.0], mean_brightness [0 - 255], is_low_contrast [bool])
    """
    if image is None or image.size == 0:
        return 0.0, 0.0, True

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if len(image.shape) == 3 else image
    mean_val = float(np.mean(gray))
    std_val = float(np.std(gray))

    # Normalized standard deviation as contrast score (0.0 to 1.0)
    contrast_score = round(min(1.0, std_val / 128.0), 3)
    mean_brightness = round(mean_val, 1)

    # Low contrast if standard deviation is below 35 or brightness is extreme
    is_low_contrast = (std_val < 35.0) or (mean_val < 60.0) or (mean_val > 240.0)

    return contrast_score, mean_brightness, is_low_contrast
