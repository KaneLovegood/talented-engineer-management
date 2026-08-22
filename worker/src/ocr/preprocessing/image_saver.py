"""Utility to save preprocessed images for visual inspection and audit."""

from __future__ import annotations

import os
import time
from pathlib import Path
from typing import Optional
import cv2
import numpy as np


def get_preprocessed_output_dir() -> Path:
    """Return the absolute path to worker/preprocessed_images/ directory."""
    output_dir = Path(__file__).resolve().parents[3] / "preprocessed_images"
    output_dir.mkdir(parents=True, exist_ok=True)
    return output_dir


def save_preprocessed_image(
    image: np.ndarray,
    page_number: int = 1,
    pipeline_name: str = "adaptive",
    source_name: Optional[str] = None,
) -> tuple[Path, Path]:
    """
    Save preprocessed image to disk:
    1. 'latest_preprocessed.png' (or 'latest_preprocessed_page_{N}.png') for immediate review.
    2. 'preprocessed_{timestamp}_page_{N}_{pipeline}.png' for historical tracking.

    Returns:
        tuple[Path, Path]: (latest_filepath, history_filepath)
    """
    output_dir = get_preprocessed_output_dir()
    timestamp = time.strftime("%Y%m%d_%H%M%S")

    # Name for quick access
    if page_number > 1:
        latest_filename = f"latest_preprocessed_page_{page_number}.png"
    else:
        latest_filename = "latest_preprocessed.png"

    # Name for history
    clean_pipeline = pipeline_name.replace(" ", "_")
    history_filename = f"preprocessed_{timestamp}_page_{page_number}_{clean_pipeline}.png"

    latest_path = output_dir / latest_filename
    history_path = output_dir / history_filename

    # Handle image encoding safely (works on Windows with Unicode paths)
    is_success, encoded_img = cv2.imencode(".png", image)
    if is_success:
        with open(latest_path, "wb") as f:
            f.write(encoded_img.tobytes())
        with open(history_path, "wb") as f:
            f.write(encoded_img.tobytes())
    else:
        # Fallback to cv2.imwrite
        cv2.imwrite(str(latest_path), image)
        cv2.imwrite(str(history_path), image)

    return latest_path, history_path
