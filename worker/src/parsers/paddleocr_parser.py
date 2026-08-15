"""Lazy PaddleOCR adapter for scanned PDFs and image evidence."""

from __future__ import annotations

import os
import tempfile
from collections.abc import Mapping
from pathlib import Path
from typing import Any, Dict, List, Optional, Protocol


class OcrPredictor(Protocol):
    def predict(self, source: str) -> Any: ...


def _environment_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class PaddleOcrParser:
    """Convert PaddleOCR 3.x results to the worker's page-layout contract."""

    def __init__(self, predictor: Optional[OcrPredictor] = None):
        self._predictor = predictor

    def extract_layout(self, source_path: Path) -> List[Dict[str, Any]]:
        results = self._get_predictor().predict(str(source_path))
        pages: List[Dict[str, Any]] = []
        for fallback_index, result in enumerate(results):
            data = self._result_data(result)
            texts = [str(value).strip() for value in data.get("rec_texts", []) if str(value).strip()]
            page_index = data.get("page_index")
            page_number = page_index + 1 if isinstance(page_index, int) else fallback_index + 1
            pages.append(
                {
                    "page": page_number,
                    "text": "\n".join(texts),
                    "width": 1,
                    "height": 1,
                    "words": [
                        {
                            "text": text,
                            "bbox": {
                                "page": page_number,
                                "ymin": 0.0,
                                "xmin": 0.0,
                                "ymax": 1.0,
                                "xmax": 1.0,
                            },
                        }
                        for text in texts
                    ],
                }
            )
        return pages

    def _get_predictor(self) -> OcrPredictor:
        if self._predictor is None:
            default_cache = Path(tempfile.gettempdir()) / "talent-pdf-worker-paddlex"
            os.environ.setdefault("PADDLE_PDX_CACHE_HOME", str(default_cache))
            from paddleocr import PaddleOCR

            self._predictor = PaddleOCR(
                lang=os.getenv("OCR_LANGUAGE", "en"),
                use_doc_orientation_classify=False,
                use_doc_unwarping=False,
                use_textline_orientation=False,
                # PaddlePaddle 3.3.x currently fails on Windows for the default
                # PP-OCRv6 graph when oneDNN converts PIR array attributes.
                enable_mkldnn=_environment_flag("OCR_ENABLE_MKLDNN", False),
            )
        return self._predictor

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
