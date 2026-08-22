"""Unit tests for OCR preprocessing modules."""

import numpy as np

from src.image.preprocessor import (
    adaptive_gaussian_threshold,
    apply_clahe,
    bilateral_denoise,
    fit_dimensions,
    median_denoise,
    otsu_threshold,
    rotate_image,
    scale_image,
    unsharp_mask,
)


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


def test_save_preprocessed_image(monkeypatch):
    from src.image.storage import save_preprocessed_image

    monkeypatch.setenv("PREPROCESSING_SAVE_IMAGES", "true")
    img = np.ones((100, 100, 3), dtype=np.uint8) * 200
    latest_path, history_path = save_preprocessed_image(
        img, page_number=1, pipeline_name="test_pipeline", save_history=True
    )

    assert latest_path.exists()
    assert history_path.exists()
    assert latest_path.name == "latest_preprocessed.png"
    assert "test_pipeline" in history_path.name


def test_normalize_text_line_orientation():
    from src.image import normalize_text_line_orientation

    # Horizontal crop (w > h): should remain unchanged
    horiz = np.zeros((30, 200, 3), dtype=np.uint8)
    assert normalize_text_line_orientation(horiz).shape == (30, 200, 3)

    # Vertical crop (h > w * 1.2): should be rotated 90 degrees CCW to become (30, 200, 3)
    vert = np.zeros((200, 30, 3), dtype=np.uint8)
    assert normalize_text_line_orientation(vert).shape == (30, 200, 3)
