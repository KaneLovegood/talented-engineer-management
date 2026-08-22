"""Perspective transformation for document rectification."""

from __future__ import annotations

import cv2
import numpy as np


def rectify_perspective(image: np.ndarray, corners: np.ndarray) -> np.ndarray:
    """
    Apply 4-point perspective transform to rectify document quadrangle into flat rectangle.
    corners: numpy array of 4 points in order [TL, TR, BR, BL]
    """
    if image is None or image.size == 0 or corners is None or len(corners) != 4:
        return image

    tl, tr, br, bl = corners

    # Compute width of new image
    width_a = np.sqrt(((br[0] - bl[0]) ** 2) + ((br[1] - bl[1]) ** 2))
    width_b = np.sqrt(((tr[0] - tl[0]) ** 2) + ((tr[1] - tl[1]) ** 2))
    max_width = max(int(width_a), int(width_b))

    # Compute height of new image
    height_a = np.sqrt(((tr[0] - br[0]) ** 2) + ((tr[1] - br[1]) ** 2))
    height_b = np.sqrt(((tl[0] - bl[0]) ** 2) + ((tl[1] - bl[1]) ** 2))
    max_height = max(int(height_a), int(height_b))

    if max_width <= 0 or max_height <= 0:
        return image

    destination = np.array(
        [
            [0, 0],
            [max_width - 1, 0],
            [max_width - 1, max_height - 1],
            [0, max_height - 1],
        ],
        dtype=np.float32,
    )

    source = corners.astype(np.float32)
    matrix = cv2.getPerspectiveTransform(source, destination)
    warped = cv2.warpPerspective(
        image, matrix, (max_width, max_height), flags=cv2.INTER_CUBIC
    )
    return warped
