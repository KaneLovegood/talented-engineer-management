"""Lazy PaddleOCR adapter for scanned PDFs and image evidence."""

from __future__ import annotations

import os
import tempfile
from collections.abc import Mapping, Sequence
from math import isfinite
from numbers import Real
from pathlib import Path
from typing import Any, Dict, List, Optional, Protocol


class OcrPredictor(Protocol):
    def predict(self, source: str) -> Any: ...


def _environment_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _confidence(value: Any) -> Optional[float]:
    if isinstance(value, bool) or not isinstance(value, Real):
        return None
    numeric_value = float(value)
    if not isfinite(numeric_value):
        return None
    return max(0.0, min(1.0, numeric_value))


def _validated_confidence(value: Any, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, Real):
        raise ValueError(f"{name} must be a number between 0 and 1")
    numeric_value = float(value)
    if not isfinite(numeric_value) or not 0.0 <= numeric_value <= 1.0:
        raise ValueError(f"{name} must be between 0 and 1")
    return numeric_value


def _environment_confidence(name: str, default: float) -> float:
    raw_value = os.getenv(name)
    value = default if raw_value is None else float(raw_value)
    return _validated_confidence(value, name)


class PaddleOcrParser:
    """Convert PaddleOCR 3.x results to the worker's page-layout contract."""

    _MODEL_VARIANTS = {"auto", "tiny", "small", "medium"}

    def __init__(
        self,
        predictor: Optional[OcrPredictor] = None,
        min_line_confidence: Optional[float] = None,
    ):
        self._predictor = predictor
        self._min_line_confidence = (
            _environment_confidence("OCR_MIN_LINE_CONFIDENCE", 0.6)
            if min_line_confidence is None
            else _validated_confidence(
                min_line_confidence, "min_line_confidence"
            )
        )

    def extract_layout(self, source_path: Path) -> List[Dict[str, Any]]:
        results = self._get_predictor().predict(str(source_path))
        pages: List[Dict[str, Any]] = []
        for fallback_index, result in enumerate(results):
            data = self._result_data(result)
            page_index = data.get("page_index")
            page_number = page_index + 1 if isinstance(page_index, int) else fallback_index + 1
            width, height = self._page_dimensions(data)
            raw_texts = list(data.get("rec_texts", []))
            raw_scores = list(data.get("rec_scores", []))
            box_values = data.get("rec_boxes")
            if box_values is None:
                box_values = data.get("rec_polys")
            raw_boxes = list(box_values) if box_values is not None else []
            recognized_confidences: List[float] = []
            words: List[Dict[str, Any]] = []
            discarded_line_count = 0

            for index, raw_text in enumerate(raw_texts):
                recognized_text = str(raw_text).strip()
                if not recognized_text:
                    continue
                line_confidence = (
                    _confidence(raw_scores[index]) if index < len(raw_scores) else None
                )
                if line_confidence is not None:
                    recognized_confidences.append(line_confidence)
                    if line_confidence < self._min_line_confidence:
                        discarded_line_count += 1
                        continue

                word: Dict[str, Any] = {"text": recognized_text}
                if line_confidence is not None:
                    word["confidence"] = line_confidence
                if index < len(raw_boxes):
                    bbox = self._normalized_bbox(
                        raw_boxes[index], width, height, page_number
                    )
                    if bbox is not None:
                        word["bbox"] = bbox
                words.append(word)

            page: Dict[str, Any] = {
                "page": page_number,
                "text": "\n".join(word["text"] for word in words),
                "width": width or 1,
                "height": height or 1,
                "words": words,
            }
            if recognized_confidences:
                page["averageConfidence"] = round(
                    sum(recognized_confidences) / len(recognized_confidences), 4
                )
            if discarded_line_count:
                page["discardedLineCount"] = discarded_line_count
            pages.append(page)
        return pages

    def _get_predictor(self) -> OcrPredictor:
        if self._predictor is None:
            default_cache = Path(tempfile.gettempdir()) / "talent-pdf-worker-paddlex"
            os.environ.setdefault("PADDLE_PDX_CACHE_HOME", str(default_cache))
            from paddleocr import PaddleOCR

            model_variant = os.getenv("OCR_MODEL_VARIANT", "small").strip().lower()
            if model_variant not in self._MODEL_VARIANTS:
                allowed = ", ".join(sorted(self._MODEL_VARIANTS))
                raise ValueError(f"OCR_MODEL_VARIANT must be one of: {allowed}")
            options: Dict[str, Any] = {
                "device": os.getenv("OCR_DEVICE", "cpu").strip() or "cpu",
                "use_doc_orientation_classify": False,
                "use_doc_unwarping": False,
                "use_textline_orientation": False,
                # PaddlePaddle 3.3.x currently fails on Windows for the default
                # PP-OCRv6 graph when oneDNN converts PIR array attributes.
                "enable_mkldnn": _environment_flag("OCR_ENABLE_MKLDNN", False),
            }
            if model_variant == "auto":
                options.update(
                    lang=os.getenv("OCR_LANGUAGE", "vi").strip() or "vi",
                    ocr_version="PP-OCRv6",
                )
            else:
                options.update(
                    text_detection_model_name=f"PP-OCRv6_{model_variant}_det",
                    text_recognition_model_name=f"PP-OCRv6_{model_variant}_rec",
                )
            self._predictor = PaddleOCR(**options)
        return self._predictor

    @staticmethod
    def _page_dimensions(data: Mapping[str, Any]) -> tuple[Optional[float], Optional[float]]:
        preprocessor_result = data.get("doc_preprocessor_res")
        if not isinstance(preprocessor_result, Mapping):
            return None, None
        output_image = preprocessor_result.get("output_img")
        shape = getattr(output_image, "shape", None)
        if not isinstance(shape, Sequence) or len(shape) < 2:
            return None, None
        height, width = shape[0], shape[1]
        if (
            isinstance(width, bool)
            or isinstance(height, bool)
            or not isinstance(width, Real)
            or not isinstance(height, Real)
            or width <= 0
            or height <= 0
        ):
            return None, None
        return float(width), float(height)

    @staticmethod
    def _normalized_bbox(
        raw_box: Any,
        width: Optional[float],
        height: Optional[float],
        page_number: int,
    ) -> Optional[Dict[str, Any]]:
        if width is None or height is None:
            return None
        to_list = getattr(raw_box, "tolist", None)
        if callable(to_list):
            raw_box = to_list()
        if not isinstance(raw_box, Sequence) or isinstance(raw_box, (str, bytes)):
            return None

        coordinates: List[tuple[float, float]] = []
        if len(raw_box) >= 4 and all(
            isinstance(value, Real) and not isinstance(value, bool)
            for value in raw_box[:4]
        ):
            coordinates = [
                (float(raw_box[0]), float(raw_box[1])),
                (float(raw_box[2]), float(raw_box[3])),
            ]
        else:
            for point in raw_box:
                to_list = getattr(point, "tolist", None)
                if callable(to_list):
                    point = to_list()
                if (
                    isinstance(point, Sequence)
                    and len(point) >= 2
                    and isinstance(point[0], Real)
                    and isinstance(point[1], Real)
                    and not isinstance(point[0], bool)
                    and not isinstance(point[1], bool)
                ):
                    coordinates.append((float(point[0]), float(point[1])))
        if not coordinates:
            return None

        x_values = [point[0] for point in coordinates]
        y_values = [point[1] for point in coordinates]
        return {
            "page": page_number,
            "ymin": max(0.0, min(1.0, min(y_values) / height)),
            "xmin": max(0.0, min(1.0, min(x_values) / width)),
            "ymax": max(0.0, min(1.0, max(y_values) / height)),
            "xmax": max(0.0, min(1.0, max(x_values) / width)),
        }

    @staticmethod
    def _result_data(result: Any) -> Mapping[str, Any]:
        if isinstance(result, Mapping):
            return result
        serialized = getattr(result, "json", None)
        if callable(serialized):
            serialized = serialized()
        if isinstance(serialized, Mapping):
            nested = serialized.get("res")
            return nested if isinstance(nested, Mapping) else serialized
        raise TypeError("PaddleOCR returned an unsupported result shape")
