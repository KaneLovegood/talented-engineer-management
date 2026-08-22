"""OCR Preprocessing modules."""

from src.ocr.preprocessing.scaler import scale_image, fit_dimensions
from src.ocr.preprocessing.deskew import rotate_image
from src.ocr.preprocessing.perspective import rectify_perspective
from src.ocr.preprocessing.contrast import apply_clahe
from src.ocr.preprocessing.binarization import otsu_threshold, adaptive_gaussian_threshold
from src.ocr.preprocessing.denoise import bilateral_denoise, median_denoise
from src.ocr.preprocessing.sharpen import unsharp_mask

from src.ocr.preprocessing.image_saver import (
    save_preprocessed_image,
    get_preprocessed_output_dir,
)

__all__ = [
    "scale_image",
    "fit_dimensions",
    "rotate_image",
    "rectify_perspective",
    "apply_clahe",
    "otsu_threshold",
    "adaptive_gaussian_threshold",
    "bilateral_denoise",
    "median_denoise",
    "unsharp_mask",
    "save_preprocessed_image",
    "get_preprocessed_output_dir",
]
