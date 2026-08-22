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
        from src.ocr.analyzer.image_analyzer import ImageQualityAnalyzer
        from src.ocr.pipeline.adaptive_selector import AdaptivePreprocessor
        from src.ocr.preprocessing.image_saver import save_preprocessed_image
        import cv2
        import numpy as np

        path_obj = Path(source_path)
        is_image = path_obj.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"}
        is_pdf = path_obj.suffix.lower() == ".pdf"

        # 1. Image preprocessing flow
        if path_obj.exists() and is_image:
            try:
                image_bytes = np.fromfile(str(path_obj), dtype=np.uint8)
                image = cv2.imdecode(image_bytes, cv2.IMREAD_COLOR)
                if image is not None and image.size > 0:
                    analyzer = ImageQualityAnalyzer()
                    report = analyzer.analyze(image)
                    preprocessed = AdaptivePreprocessor.preprocess(image, report)
                    latest_path, history_path = save_preprocessed_image(
                        preprocessed,
                        page_number=1,
                        pipeline_name=report.recommended_pipeline,
                        source_name=path_obj.stem,
                    )
                    print("\n" + "=" * 55)
                    print(" [PREPROCESSING] KẾT QUẢ TIỀN XỬ LÝ HÌNH ẢNH:")
                    print("=" * 55)
                    print(f" - Kích thước ban đầu: {report.width}x{report.height}")
                    print(f" - Độ mờ (Blur score): {report.blur_score:.2f} ({'Mờ' if report.is_blurry else 'Rõ nét'})")
                    print(f" - Độ tương phản: {report.contrast_score:.2f} ({'Thấp' if report.is_low_contrast else 'Tốt'})")
                    print(f" - Độ nghiêng (Skew angle): {report.skew_angle:.2f}°")
                    print(f" - Phối cảnh (Perspective): {'Có biến dạng' if report.has_perspective else 'Phẳng'})")
                    print(f" - Pipeline áp dụng: {report.recommended_pipeline}")
                    steps_str = ", ".join(report.recommended_steps) if report.recommended_steps else "Không cần biến đổi"
                    print(f" - Các bước thực hiện: {steps_str}")
                    print(f" - Kích thước sau xử lý: {preprocessed.shape[1]}x{preprocessed.shape[0]}")
                    print(f" [THÀNH CÔNG] ĐÃ LƯU ẢNH TIỀN XỬ LÝ TẠI:")
                    print(f"   -> {latest_path}")
                    print("=" * 55 + "\n")

                    results = self._get_predictor().predict(str(latest_path))
                    return self._format_results(results)
            except Exception as prep_err:
                print(f"[PaddleOcrParser] Preprocessing fallback: {prep_err}")

        # 2. PDF multi-page preprocessing flow
        elif path_obj.exists() and is_pdf:
            try:
                import pymupdf as fitz
                doc = fitz.open(str(path_obj))
                if len(doc) > 0:
                    all_pages: List[Dict[str, Any]] = []
                    analyzer = ImageQualityAnalyzer()
                    for page_idx, page in enumerate(doc):
                        pix = page.get_pixmap(dpi=200)
                        img_np = np.frombuffer(pix.samples, dtype=np.uint8).reshape((pix.height, pix.width, pix.n))
                        if pix.n == 4:
                            img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGBA2BGR)
                        elif pix.n == 3:
                            img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
                        else:
                            img_bgr = img_np
                        report = analyzer.analyze(img_bgr)
                        preprocessed = AdaptivePreprocessor.preprocess(img_bgr, report)
                        latest_path, _ = save_preprocessed_image(
                            preprocessed,
                            page_number=page_idx + 1,
                            pipeline_name=report.recommended_pipeline,
                            source_name=path_obj.stem,
                        )
                        print(f" [PREPROCESSING] Đã tiền xử lý trang {page_idx + 1}/{len(doc)} -> {latest_path}")
                        results = self._get_predictor().predict(str(latest_path))
                        parsed_pages = self._format_results(results, fallback_page_number=page_idx + 1)
                        all_pages.extend(parsed_pages)
                    doc.close()
                    if all_pages:
                        return all_pages
            except Exception as pdf_err:
                print(f"[PaddleOcrParser] PDF Preprocessing fallback: {pdf_err}")

        # 3. Direct/mock fallback
        results = self._get_predictor().predict(str(source_path))
        return self._format_results(results)

    def _format_results(
        self, results: Any, fallback_page_number: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        from src.ocr.postprocess.vietnamese_normalizer import normalize_vietnamese_text

        pages: List[Dict[str, Any]] = []
        for fallback_index, result in enumerate(results):
            data = self._result_data(result)
            page_index = data.get("page_index")
            if fallback_page_number is not None:
                page_number = fallback_page_number
            elif isinstance(page_index, int):
                page_number = page_index + 1
            else:
                page_number = fallback_index + 1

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

                normalized_text = normalize_vietnamese_text(recognized_text)
                word: Dict[str, Any] = {"text": normalized_text}
                if line_confidence is not None:
                    word["confidence"] = line_confidence
                if index < len(raw_boxes):
                    bbox = self._normalized_bbox(
                        raw_boxes[index], width, height, page_number
                    )
                    if bbox is not None:
                        word["bbox"] = bbox
                words.append(word)

            raw_page_text = "\n".join(word["text"] for word in words)
            page: Dict[str, Any] = {
                "page": page_number,
                "text": normalize_vietnamese_text(raw_page_text),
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
            from paddleocr import PaddleOCR  # type: ignore[import-not-found, import-untyped]

            model_variant = os.getenv("OCR_MODEL_VARIANT", "small").strip().lower()
            if model_variant not in self._MODEL_VARIANTS:
                allowed = ", ".join(sorted(self._MODEL_VARIANTS))
                raise ValueError(f"OCR_MODEL_VARIANT must be one of: {allowed}")
            unclip_ratio = float(os.getenv("OCR_UNCLIP_RATIO", "1.8"))
            options: Dict[str, Any] = {
                "device": os.getenv("OCR_DEVICE", "cpu").strip() or "cpu",
                "use_doc_orientation_classify": False,
                "use_doc_unwarping": False,
                "use_textline_orientation": False,
                # PaddlePaddle 3.3.x currently fails on Windows for the default
                # PP-OCRv6 graph when oneDNN converts PIR array attributes.
                "enable_mkldnn": _environment_flag("OCR_ENABLE_MKLDNN", False),
                "text_det_unclip_ratio": unclip_ratio,
            }
            lang = os.getenv("OCR_LANGUAGE", "vi").strip() or "vi"
            if model_variant == "auto":
                options.update(
                    lang=lang,
                    ocr_version="PP-OCRv6",
                )
            else:
                options.update(
                    lang=lang,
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
