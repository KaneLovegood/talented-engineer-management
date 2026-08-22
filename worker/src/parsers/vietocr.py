"""VietOCR line recognition engine adapter for high-accuracy Vietnamese OCR."""

from __future__ import annotations

import os
from typing import Any

import numpy as np
from PIL import Image


class VietOcrPredictor:
    """Wrapper around VietOCR line recognition model."""

    _SUPPORTED_MODELS = {"vgg_transformer", "vgg_seq2seq", "transformer"}

    def __init__(
        self,
        model_name: str | None = None,
        device: str | None = None,
        beamsearch: bool | None = None,
    ):
        self._model_name = (
            model_name or os.getenv("VIETOCR_MODEL_NAME", "vgg_transformer").strip().lower()
        )
        if self._model_name not in self._SUPPORTED_MODELS:
            allowed = ", ".join(sorted(self._SUPPORTED_MODELS))
            raise ValueError(f"VIETOCR_MODEL_NAME must be one of: {allowed}")

        self._device = device or os.getenv("VIETOCR_DEVICE", "cpu").strip().lower()
        self._beamsearch = (
            beamsearch
            if beamsearch is not None
            else os.getenv("VIETOCR_BEAMSEARCH", "false").strip().lower()
            in {"1", "true", "yes", "on"}
        )
        self._detector: Any = None

    def _get_detector(self) -> Any:
        if self._detector is None:
            from vietocr.tool.config import Cfg
            from vietocr.tool.predictor import Predictor

            config = Cfg.load_config_from_name(self._model_name)
            config["device"] = self._device
            config["predictor"]["beamsearch"] = self._beamsearch
            self._detector = Predictor(config)
        return self._detector

    def predict_crop(self, crop_image: np.ndarray | Image.Image) -> str:
        """
        Predict Vietnamese text from a cropped bounding box image patch.

        Accepts OpenCV BGR numpy array or PIL Image.
        """
        if crop_image is None:
            return ""

        if isinstance(crop_image, np.ndarray):
            if crop_image.size == 0:
                return ""
            if len(crop_image.shape) == 3 and crop_image.shape[2] == 3:
                rgb_img = crop_image[:, :, ::-1]
                pil_img = Image.fromarray(rgb_img)
            elif len(crop_image.shape) == 2:
                pil_img = Image.fromarray(crop_image).convert("RGB")
            else:
                pil_img = Image.fromarray(crop_image)
        elif isinstance(crop_image, Image.Image):
            pil_img = crop_image.convert("RGB")
        else:
            return ""

        detector = self._get_detector()
        result_text = detector.predict(pil_img)
        return str(result_text).strip()

    def predict_crops_batch(self, crop_images: list[np.ndarray | Image.Image]) -> list[str]:
        """
        Predict Vietnamese text from a list of cropped bounding box image patches in a single batch call.
        Significantly faster than single-crop sequential prediction on CPU.
        """
        if not crop_images:
            return []

        pil_images: list[Image.Image] = []
        for crop in crop_images:
            if crop is None:
                continue
            if isinstance(crop, np.ndarray):
                if crop.size == 0:
                    continue
                if len(crop.shape) == 3 and crop.shape[2] == 3:
                    rgb_img = crop[:, :, ::-1]
                    pil_img = Image.fromarray(rgb_img)
                elif len(crop.shape) == 2:
                    pil_img = Image.fromarray(crop).convert("RGB")
                else:
                    pil_img = Image.fromarray(crop)
            elif isinstance(crop, Image.Image):
                pil_img = crop.convert("RGB")
            else:
                continue
            pil_images.append(pil_img)

        if not pil_images:
            return [""] * len(crop_images)

        detector = self._get_detector()
        results = detector.predict_batch(pil_images)
        return [str(res).strip() for res in results]
