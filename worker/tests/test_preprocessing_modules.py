"""Unit tests for OCR preprocessing modules."""

import numpy as np
import cv2
import pytest

from src.ocr.preprocessing.scaler import scale_image, fit_dimensions
from src.ocr.preprocessing.deskew import rotate_image
from src.ocr.preprocessing.perspective import rectify_perspective
from src.ocr.preprocessing.contrast import apply_clahe
from src.ocr.preprocessing.binarization import otsu_threshold, adaptive_gaussian_threshold
from src.ocr.preprocessing.denoise import bilateral_denoise, median_denoise
from src.ocr.preprocessing.sharpen import unsharp_mask


def test_scale_image():
    img = np.ones((100, 200, 3), dtype=np.uint8)
    scaled = scale_image(img, 2.0)
    assert scaled.shape == (200, 400, 3)

    downscaled = scale_image(img, 0.5)
    assert downscaled.shape == (50, 100, 3)


def test_fit_dimensions():
    # Very small image should be scaled up
    small_img = np.ones((100, 200, 3), dtype=np.uint8)
    fitted = fit_dimensions(small_img, min_dimension=400)
    assert min(fitted.shape[:2]) >= 400


def test_rotate_image():
    img = np.ones((100, 100, 3), dtype=np.uint8) * 255
    rotated = rotate_image(img, 45.0)
    assert rotated.shape[0] > 100
    assert rotated.shape[1] > 100


def test_apply_clahe():
    img = np.random.randint(50, 200, (100, 100, 3), dtype=np.uint8)
    clahe_img = apply_clahe(img)
    assert clahe_img.shape == img.shape


def test_binarization():
    img = np.random.randint(0, 256, (100, 100, 3), dtype=np.uint8)
    otsu_img = otsu_threshold(img)
    assert otsu_img.shape == img.shape

    adapt_img = adaptive_gaussian_threshold(img)
    assert adapt_img.shape == img.shape


def test_denoise_and_sharpen():
    img = np.random.randint(0, 256, (100, 100, 3), dtype=np.uint8)
    denoised = bilateral_denoise(img)
    assert denoised.shape == img.shape

    median = median_denoise(img)
    assert median.shape == img.shape

    sharpened = unsharp_mask(img)
    assert sharpened.shape == img.shape


def test_save_preprocessed_image(tmp_path):
    from src.ocr.preprocessing.image_saver import save_preprocessed_image

    img = np.ones((100, 100, 3), dtype=np.uint8) * 200
    latest_path, history_path = save_preprocessed_image(img, page_number=1, pipeline_name="test_pipeline")

    assert latest_path.exists()
    assert history_path.exists()
    assert latest_path.name == "latest_preprocessed.png"
    assert "test_pipeline" in history_path.name
