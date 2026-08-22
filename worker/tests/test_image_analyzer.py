"""Unit tests for Image Quality Analyzer modules."""

import numpy as np
import cv2
import pytest

from src.ocr.analyzer.blur_detector import compute_blur_score, is_blurry
from src.ocr.analyzer.contrast_analyzer import analyze_contrast_and_brightness
from src.ocr.analyzer.skew_detector import detect_skew_angle
from src.ocr.analyzer.perspective_detector import detect_document_corners
from src.ocr.analyzer.image_analyzer import ImageQualityAnalyzer


def test_blur_detector():
    # Sharp synthetic image with sharp edge transitions
    sharp_img = np.zeros((200, 200, 3), dtype=np.uint8)
    sharp_img[:, :100] = 255
    cv2.putText(sharp_img, "TEST", (30, 100), cv2.FONT_HERSHEY_SIMPLEX, 2, (0, 0, 0), 3)

    sharp_score = compute_blur_score(sharp_img)
    assert sharp_score > 100.0
    assert not is_blurry(sharp_img)

    # Blurry image
    blurry_img = cv2.GaussianBlur(sharp_img, (25, 25), 0)
    blur_score = compute_blur_score(blurry_img)
    assert blur_score < sharp_score
    assert is_blurry(blurry_img, threshold=80.0)


def test_contrast_analyzer():
    # Normal contrast
    img = np.ones((100, 100, 3), dtype=np.uint8) * 128
    img[20:80, 20:80] = 0
    score, brightness, is_low = analyze_contrast_and_brightness(img)
    assert score > 0.3
    assert not is_low

    # Washed out / flat low contrast
    flat_img = np.ones((100, 100, 3), dtype=np.uint8) * 200
    flat_score, _, is_flat_low = analyze_contrast_and_brightness(flat_img)
    assert is_flat_low


def test_skew_detector_flat():
    # Horizontal flat image
    img = np.ones((200, 400, 3), dtype=np.uint8) * 255
    cv2.putText(img, "TEST HORIZONTAL LINE", (20, 100), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 0), 2)
    angle = detect_skew_angle(img)
    assert abs(angle) < 1.0


def test_image_quality_analyzer_recommendation():
    analyzer = ImageQualityAnalyzer()

    # Normal clean image
    clean_img = np.ones((800, 600, 3), dtype=np.uint8) * 255
    cv2.putText(clean_img, "CLEAN DOCUMENT", (50, 100), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 0, 0), 2)

    report = analyzer.analyze(clean_img)
    assert report.width == 600
    assert report.height == 800
    assert report.recommended_pipeline in {"fast", "contrast"}
