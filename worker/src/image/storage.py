"""Image persistence helpers for debug inspection, bounding box cropping, and visual audits."""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

import cv2
import numpy as np


def get_preprocessed_output_dir() -> Path:
    """Return the absolute path to worker/output/preprocessed_images/ directory."""
    output_dir = Path(__file__).resolve().parents[2] / "output" / "preprocessed_images"
    output_dir.mkdir(parents=True, exist_ok=True)
    return output_dir


def get_crops_output_dir(source_name: str | None = None) -> Path:
    """Return the output directory for cropped bounding box images under worker/output/."""
    base_dir = Path(__file__).resolve().parents[2] / "output" / "extracted_crops"
    if source_name:
        sanitized = re.sub(r'[\\/*?:"<>| ]', "_", source_name).strip("_")
        output_dir = base_dir / sanitized
    else:
        output_dir = base_dir
    output_dir.mkdir(parents=True, exist_ok=True)
    return output_dir


def save_preprocessed_image(
    image: np.ndarray,
    page_number: int = 1,
    pipeline_name: str = "adaptive",
    source_name: str | None = None,
    save_history: bool | None = None,
) -> tuple[Path, Path]:
    """
    Save preprocessed image to disk:
    1. 'latest_preprocessed.png' (or 'latest_preprocessed_page_{N}.png') for immediate review.
    2. 'preprocessed_page_{N}_{pipeline}.png' when history is enabled.

    Returns:
        tuple[Path, Path]: (latest_filepath, history_filepath)
    """
    output_dir = get_preprocessed_output_dir()
    latest_filename = (
        f"latest_preprocessed_page_{page_number}.png"
        if page_number > 1
        else "latest_preprocessed.png"
    )
    clean_pipeline = pipeline_name.replace(" ", "_")
    history_filename = f"preprocessed_page_{page_number}_{clean_pipeline}.png"

    latest_path = output_dir / latest_filename
    history_path = output_dir / history_filename

    save_enabled = os.getenv("PREPROCESSING_SAVE_IMAGES", "true").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    should_save_history = (
        os.getenv("PREPROCESSING_SAVE_HISTORY", "false").strip().lower()
        in {
            "1",
            "true",
            "yes",
            "on",
        }
        if save_history is None
        else save_history
    )

    if save_enabled:
        is_success, encoded_img = cv2.imencode(".png", image)
        if is_success:
            with open(latest_path, "wb") as f:
                f.write(encoded_img.tobytes())
            if should_save_history:
                with open(history_path, "wb") as f:
                    f.write(encoded_img.tobytes())
        else:
            cv2.imwrite(str(latest_path), image)
            if should_save_history:
                cv2.imwrite(str(history_path), image)

    return latest_path, history_path


def _tight_crop_box(crop_img: np.ndarray, margin: int = 1) -> np.ndarray:
    """
    Trim empty top/bottom/left/right whitespace and bleeding artifacts from adjacent lines.
    Uses horizontal and vertical intensity projections.
    """
    if crop_img is None or crop_img.size == 0:
        return crop_img

    h, w = crop_img.shape[:2]
    if h <= 6 or w <= 6:
        return crop_img

    gray = cv2.cvtColor(crop_img, cv2.COLOR_BGR2GRAY) if len(crop_img.shape) == 3 else crop_img
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)

    h_proj = np.sum(binary > 0, axis=1)
    v_proj = np.sum(binary > 0, axis=0)

    row_thresh = max(1, int(w * 0.005))
    col_thresh = max(1, int(h * 0.005))

    text_rows = np.where(h_proj >= row_thresh)[0]
    text_cols = np.where(v_proj >= col_thresh)[0]

    if len(text_rows) == 0 or len(text_cols) == 0:
        return crop_img

    min_row, max_row = text_rows[0], text_rows[-1]
    min_col, max_col = text_cols[0], text_cols[-1]

    r0 = max(0, min_row - margin)
    r1 = min(h, max_row + margin + 1)
    c0 = max(0, min_col - margin)
    c1 = min(w, max_col + margin + 1)

    if (r1 - r0) >= 3 and (c1 - c0) >= 3:
        return crop_img[r0:r1, c0:c1]

    return crop_img


def normalize_text_line_orientation(crop_img: np.ndarray) -> np.ndarray:
    """
    Ensure the crop box image is normalized to a standard horizontal text line format.
    If the image is taller than it is wide (vertical orientation, h > w * 1.2),
    rotate it 90 degrees counter-clockwise to align horizontally reading left-to-right.
    """
    if crop_img is None or crop_img.size == 0:
        return crop_img

    h, w = crop_img.shape[:2]
    if h > w * 1.2:
        return cv2.rotate(crop_img, cv2.ROTATE_90_COUNTERCLOCKWISE)

    return crop_img


def crop_and_save_bboxes(
    image: np.ndarray,
    words: list[dict[str, Any]],
    page_number: int = 1,
    source_name: str | None = None,
) -> list[Path]:
    """
    Crop each detected text bounding box from the preprocessed image and save to disk:
    'worker/extracted_crops/<source_name>/crop_{idx:03d}_p{page_number}_{safe_text}_{conf}pct.png'
    """
    if image is None or image.size == 0 or not words:
        return []

    save_enabled = os.getenv("PREPROCESSING_SAVE_BBOX_CROPS", "true").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    if not save_enabled:
        return []

    output_dir = get_crops_output_dir(source_name)
    h, w = image.shape[:2]
    saved_paths: list[Path] = []

    for idx, word_data in enumerate(words, start=1):
        bbox = word_data.get("bbox")
        if not bbox or not isinstance(bbox, dict):
            continue

        ymin_val = bbox.get("ymin", 0.0)
        xmin_val = bbox.get("xmin", 0.0)
        ymax_val = bbox.get("ymax", 1.0)
        xmax_val = bbox.get("xmax", 1.0)

        ymin = max(0, min(h - 1, int(ymin_val * h)))
        xmin = max(0, min(w - 1, int(xmin_val * w)))
        ymax = max(ymin + 1, min(h, int(ymax_val * h)))
        xmax = max(xmin + 1, min(w, int(xmax_val * w)))

        cropped = image[ymin:ymax, xmin:xmax]
        if cropped.size == 0:
            continue

        # Apply tight crop trimming to eliminate top/bottom line overlap
        cropped = _tight_crop_box(cropped, margin=1)

        # Normalize orientation: rotate vertical crops to standard horizontal text line
        cropped = normalize_text_line_orientation(cropped)

        raw_text = str(word_data.get("text", "")).strip()
        safe_text = re.sub(r'[\\/*?:"<>| \n\r\t]+', "_", raw_text)[:30].strip("_")
        conf = word_data.get("confidence")
        conf_suffix = f"_{int(conf * 100)}pct" if isinstance(conf, (int, float)) else ""

        filename = f"crop_{idx:03d}_p{page_number}_{safe_text}{conf_suffix}.png"
        crop_path = output_dir / filename

        is_success, encoded_img = cv2.imencode(".png", cropped)
        if is_success:
            with open(crop_path, "wb") as f:
                f.write(encoded_img.tobytes())
        else:
            cv2.imwrite(str(crop_path), cropped)

        saved_paths.append(crop_path)

    return saved_paths


def save_annotated_bboxes_image(
    image: np.ndarray,
    words: list[dict[str, Any]],
    page_number: int = 1,
    source_name: str | None = None,
) -> tuple[Path, Path]:
    """
    Draw colored bounding boxes with index markers and confidence overlay on the image.

    Saves:
    1. 'latest_annotated_bboxes.png' (in extracted_crops/)
    2. 'annotated_page_{N}.png' (in extracted_crops/<source_name>/)
    """
    if image is None or image.size == 0:
        base_dir = get_crops_output_dir(source_name)
        return (
            base_dir / "latest_annotated_bboxes.png",
            base_dir / f"annotated_page_{page_number}.png",
        )

    annotated = image.copy()
    h, w = image.shape[:2]

    for idx, word_data in enumerate(words, start=1):
        bbox = word_data.get("bbox")
        if not bbox or not isinstance(bbox, dict):
            continue

        ymin = max(0, min(h - 1, int(bbox.get("ymin", 0.0) * h)))
        xmin = max(0, min(w - 1, int(bbox.get("xmin", 0.0) * w)))
        ymax = max(ymin + 1, min(h, int(bbox.get("ymax", 1.0) * h)))
        xmax = max(xmin + 1, min(w, int(bbox.get("xmax", 1.0) * w)))

        # Bright outline
        cv2.rectangle(annotated, (xmin, ymin), (xmax, ymax), (0, 220, 0), 2)

        # Label tag
        label = f"#{idx}"
        conf = word_data.get("confidence")
        if isinstance(conf, (int, float)):
            label += f" ({int(conf * 100)}%)"

        font = cv2.FONT_HERSHEY_SIMPLEX
        font_scale = 0.4
        font_thickness = 1
        (text_w, text_h), baseline = cv2.getTextSize(label, font, font_scale, font_thickness)

        tag_ymin = max(0, ymin - text_h - 4)
        tag_ymax = ymin
        tag_xmax = min(w, xmin + text_w + 6)

        cv2.rectangle(annotated, (xmin, tag_ymin), (tag_xmax, tag_ymax), (0, 180, 0), -1)
        cv2.putText(
            annotated,
            label,
            (xmin + 3, tag_ymax - 2),
            font,
            font_scale,
            (255, 255, 255),
            font_thickness,
            cv2.LINE_AA,
        )

    base_dir = get_crops_output_dir(None)
    source_dir = get_crops_output_dir(source_name)

    latest_path = base_dir / "latest_annotated_bboxes.png"
    history_path = source_dir / f"annotated_page_{page_number}.png"

    save_enabled = os.getenv("PREPROCESSING_SAVE_BBOX_ANNOTATED", "true").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    if save_enabled:
        is_success, encoded_img = cv2.imencode(".png", annotated)
        if is_success:
            with open(latest_path, "wb") as f:
                f.write(encoded_img.tobytes())
            with open(history_path, "wb") as f:
                f.write(encoded_img.tobytes())
        else:
            cv2.imwrite(str(latest_path), annotated)
            cv2.imwrite(str(history_path), annotated)

    return latest_path, history_path
