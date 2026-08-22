"""Unit tests for VietOcrPredictor integration."""

from __future__ import annotations

import numpy as np
import pytest
from PIL import Image

from src.parsers.vietocr import VietOcrPredictor


def test_vietocr_predictor_initialization_defaults():
    predictor = VietOcrPredictor()
    assert predictor._model_name == "vgg_transformer"
    assert predictor._device == "cpu"
    assert predictor._beamsearch is False


def test_vietocr_predictor_invalid_model_name():
    with pytest.raises(ValueError, match="VIETOCR_MODEL_NAME"):
        VietOcrPredictor(model_name="invalid_model_name")


def test_vietocr_predict_crop_empty_handles_gracefully():
    predictor = VietOcrPredictor()
    assert predictor.predict_crop(None) == ""
    assert predictor.predict_crop(np.array([])) == ""


def test_vietocr_predict_crop_pil_image_mock(monkeypatch):
    class DummyDetector:
        def predict(self, img: Image.Image) -> str:
            return "BẰNG KHÁ"

    predictor = VietOcrPredictor()
    monkeypatch.setattr(predictor, "_get_detector", lambda: DummyDetector())

    img = Image.new("RGB", (100, 30), color="white")
    text = predictor.predict_crop(img)
    assert text == "BẰNG KHÁ"


def test_vietocr_predict_crop_numpy_array_mock(monkeypatch):
    class DummyDetector:
        def predict(self, img: Image.Image) -> str:
            return "Giáo trình tiếng Việt"

    predictor = VietOcrPredictor()
    monkeypatch.setattr(predictor, "_get_detector", lambda: DummyDetector())

    img_np = np.full((30, 150, 3), 255, dtype=np.uint8)
    text = predictor.predict_crop(img_np)
    assert text == "Giáo trình tiếng Việt"
