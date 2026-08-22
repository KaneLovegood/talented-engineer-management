"""Document deskewing and rotation correction."""

from __future__ import annotations

import cv2
import numpy as np


def rotate_image(
    image: np.ndarray,
    angle: float,
    background_color: tuple[int, int, int] = (255, 255, 255),
) -> np.ndarray:
    """
    Rotate image by a given angle in degrees around center with white background padding.
    Positive angle is counter-clockwise.
    """
    if image is None or image.size == 0 or abs(angle) < 0.05:
        return image

    h, w = image.shape[:2]
    center = (w / 2.0, h / 2.0)

    # Compute rotation matrix
    matrix = cv2.getRotationMatrix2D(center, angle, 1.0)

    # Compute bounding box of rotated image to avoid clipping
    cos = np.abs(matrix[0, 0])
    sin = np.abs(matrix[0, 1])
    new_w = int((h * sin) + (w * cos))
    new_h = int((h * cos) + (w * sin))

    # Adjust translation component
    matrix[0, 2] += (new_w / 2.0) - center[0]
    matrix[1, 2] += (new_h / 2.0) - center[1]

    return cv2.warpAffine(
        image,
        matrix,
        (new_w, new_h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=background_color,
    )
