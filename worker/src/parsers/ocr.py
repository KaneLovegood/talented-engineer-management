"""PaddleOCR adapter for scanned PDFs and image evidence."""

from __future__ import annotations

import os
from collections.abc import Mapping, Sequence
from math import isfinite
from numbers import Real
from pathlib import Path
from typing import Any, Protocol

os.environ["PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK"] = "True"

from src.domain.text import normalize_vietnamese_text


class OcrPredictor(Protocol):
    def predict(self, source: str) -> Any: ...


def _environment_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def safe_print(*args: Any, **kwargs: Any) -> None:
    try:
        print(*args, **kwargs)
    except Exception:
        encoded = " ".join(str(a) for a in args).encode("ascii", "backslashreplace").decode("ascii")
        print(encoded, **kwargs)


def _confidence(value: Any) -> float | None:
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


def _reconstruct_spatial_layout(words: list[dict[str, Any]]) -> str:
    """
    Reconstruct document layout preserving both table structure (columns separated by tabs)
    and paragraph text outside tables in reading order (top-to-bottom, left-to-right).
    """
    if not words:
        return ""

    has_bboxes = any("bbox" in w and isinstance(w.get("bbox"), dict) for w in words)
    if not has_bboxes:
        return "\n".join(str(w.get("text", "")).strip() for w in words if str(w.get("text", "")).strip())

    lines: list[dict[str, Any]] = []
    for w in words:
        bbox = w.get("bbox", {})
        ymin = bbox.get("ymin", 0.0)
        ymax = bbox.get("ymax", 0.0)
        xmin = bbox.get("xmin", 0.0)
        xmax = bbox.get("xmax", 0.0)
        text = str(w.get("text", "")).strip()
        if not text:
            continue

        cy = (ymin + ymax) / 2.0
        h = ymax - ymin

        placed = False
        for line in lines:
            if abs(line["cy"] - cy) < max(0.015, h * 0.5):
                line["words"].append({"text": text, "xmin": xmin, "xmax": xmax})
                line["cy"] = (line["cy"] * line["count"] + cy) / (line["count"] + 1)
                line["count"] += 1
                placed = True
                break
        if not placed:
            lines.append({
                "cy": cy,
                "count": 1,
                "words": [{"text": text, "xmin": xmin, "xmax": xmax}],
            })

    lines.sort(key=lambda l: l["cy"])

    formatted_rows: list[str] = []
    for line in lines:
        line["words"].sort(key=lambda item: item["xmin"])
        row_str = ""
        prev_xmax = None
        for item in line["words"]:
            # If there's a spatial gap between words on the same line, format with tabs (\t) for table columns
            if prev_xmax is not None and (item["xmin"] - prev_xmax) > 0.02:
                row_str += " \t " + item["text"]
            else:
                row_str += (" " if row_str else "") + item["text"]
            prev_xmax = item["xmax"]
        formatted_rows.append(row_str)

    return "\n".join(formatted_rows)


class PaddleOcrParser:
    """Convert PaddleOCR 3.x results to the worker's page-layout contract."""

    _MODEL_VARIANTS = {"auto", "tiny", "small", "medium"}

    def __init__(
        self,
        predictor: OcrPredictor | None = None,
        min_line_confidence: float | None = None,
    ):
        self._predictor = predictor
        self._vietocr_predictor: Any = None
        self._min_line_confidence = (
            _environment_confidence("OCR_MIN_LINE_CONFIDENCE", 0.6)
            if min_line_confidence is None
            else _validated_confidence(min_line_confidence, "min_line_confidence")
        )

    def extract_layout(self, source_path: Path) -> list[dict[str, Any]]:
        import cv2
        import numpy as np

        from src.image import (
            AdaptivePreprocessor,
            ImageQualityAnalyzer,
            crop_and_save_bboxes,
            save_annotated_bboxes_image,
            save_preprocessed_image,
        )

        path_obj = Path(source_path)
        is_image = path_obj.suffix.lower() in {
            ".png",
            ".jpg",
            ".jpeg",
            ".webp",
            ".bmp",
            ".tiff",
        }
        is_pdf = path_obj.suffix.lower() == ".pdf"
        preprocessing_enabled = _environment_flag("PREPROCESSING_ENABLED", True)

        # 1. Image preprocessing flow
        if path_obj.exists() and is_image:
            try:
                image_bytes = np.fromfile(str(path_obj), dtype=np.uint8)
                image = cv2.imdecode(image_bytes, cv2.IMREAD_COLOR)
                if image is not None and image.size > 0:
                    if preprocessing_enabled:
                        analyzer = ImageQualityAnalyzer()
                        report = analyzer.analyze(image)
                        processed_img = AdaptivePreprocessor.preprocess(image, report)
                        save_images_enabled = _environment_flag(
                            "PREPROCESSING_SAVE_IMAGES", False
                        )
                        safe_print("\n" + "=" * 55)
                        safe_print(" [PREPROCESSING] KẾT QUẢ TIỀN XỬ LÝ HÌNH ẢNH:")
                        safe_print("=" * 55)
                        safe_print(f" - Kích thước ban đầu: {report.width}x{report.height}")
                        safe_print(
                            f" - Độ mờ (Blur score): {report.blur_score:.2f} ({'Mờ' if report.is_blurry else 'Rõ nét'})"
                        )
                        safe_print(
                            f" - Độ tương phản: {report.contrast_score:.2f} ({'Thấp' if report.is_low_contrast else 'Tốt'})"
                        )
                        safe_print(f" - Độ nghiêng (Skew angle): {report.skew_angle:.2f}°")
                        safe_print(
                            f" - Phối cảnh (Perspective): {'Có biến dạng' if report.has_perspective else 'Phẳng'})"
                        )
                        safe_print(f" - Pipeline áp dụng: {report.recommended_pipeline}")
                        steps_str = (
                            ", ".join(report.recommended_steps)
                            if report.recommended_steps
                            else "Không cần biến đổi"
                        )
                        safe_print(f" - Các bước thực hiện: {steps_str}")
                        safe_print(
                            f" - Kích thước sau xử lý: {processed_img.shape[1]}x{processed_img.shape[0]}"
                        )
                        if save_images_enabled:
                            latest_path, _ = save_preprocessed_image(
                                processed_img,
                                page_number=1,
                                pipeline_name=report.recommended_pipeline,
                                source_name=path_obj.stem,
                            )
                            safe_print(" [THÀNH CÔNG] ĐÃ LƯU ẢNH TIỀN XỬ LÝ TẠI:")
                            safe_print(f"   -> {latest_path}")
                            ocr_source: Any = str(latest_path)
                        else:
                            ocr_source = processed_img
                        safe_print("=" * 55 + "\n")
                    else:
                        processed_img = image
                        ocr_source = str(path_obj)

                    results = self._get_predictor().predict(ocr_source)
                    img_h, img_w = processed_img.shape[:2]
                    pages = self._format_results(
                        results, image_width=img_w, image_height=img_h
                    )

                    # Optional VietOCR recognition refinement on cropped line boxes
                    for page in pages:
                        self._apply_vietocr_refinement(processed_img, page)

                    # Bounding Box Cropping & Annotation
                    for page in pages:
                        words = page.get("words", [])
                        crop_and_save_bboxes(
                            processed_img,
                            words,
                            page_number=page.get("page", 1),
                            source_name=path_obj.stem,
                        )
                        latest_ann, _ = save_annotated_bboxes_image(
                            processed_img,
                            words,
                            page_number=page.get("page", 1),
                            source_name=path_obj.stem,
                        )
                        safe_print("=" * 55)
                        safe_print(f" [BOUNDING BOX] ĐÃ VẼ {len(words)} KHUNG CHỮ:")
                        safe_print("=" * 55)
                        safe_print(f" - Ảnh tổng quan vẽ box : {latest_ann}")
                        safe_print("=" * 55 + "\n")

                    return pages
            except Exception as prep_err:
                print(f"[PaddleOcrParser] Image Preprocessing error: {prep_err}")

        # 2. PDF multi-page preprocessing flow
        elif path_obj.exists() and is_pdf:
            try:
                import pymupdf as fitz

                doc = fitz.open(str(path_obj))
                if len(doc) > 0:
                    all_pages: list[dict[str, Any]] = []
                    analyzer = ImageQualityAnalyzer()
                    for page_idx, page in enumerate(doc):
                        pix = page.get_pixmap(dpi=200)
                        img_np = np.frombuffer(pix.samples, dtype=np.uint8).reshape(
                            (pix.height, pix.width, pix.n)
                        )
                        if pix.n == 4:
                            img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGBA2BGR)
                        elif pix.n == 3:
                            img_bgr = cv2.cvtColor(img_np, cv2.COLOR_RGB2BGR)
                        else:
                            img_bgr = img_np

                        save_images_enabled = _environment_flag(
                            "PREPROCESSING_SAVE_IMAGES", False
                        )
                        if preprocessing_enabled:
                            report = analyzer.analyze(img_bgr)
                            processed_img = AdaptivePreprocessor.preprocess(
                                img_bgr, report
                            )
                            if save_images_enabled:
                                latest_path, _ = save_preprocessed_image(
                                    processed_img,
                                    page_number=page_idx + 1,
                                    pipeline_name=report.recommended_pipeline,
                                    source_name=path_obj.stem,
                                )
                                ocr_source: Any = str(latest_path)
                            else:
                                ocr_source = processed_img
                        else:
                            processed_img = img_bgr
                            if save_images_enabled:
                                latest_path, _ = save_preprocessed_image(
                                    processed_img,
                                    page_number=page_idx + 1,
                                    pipeline_name="direct",
                                    source_name=path_obj.stem,
                                )
                                ocr_source = str(latest_path)
                            else:
                                ocr_source = processed_img

                        results = self._get_predictor().predict(ocr_source)
                        img_h, img_w = processed_img.shape[:2]
                        parsed_pages = self._format_results(
                            results,
                            fallback_page_number=page_idx + 1,
                            image_width=img_w,
                            image_height=img_h,
                        )

                        for p in parsed_pages:
                            self._apply_vietocr_refinement(processed_img, p)

                        # Bounding box cropping & annotation for PDF pages
                        for p in parsed_pages:
                            words = p.get("words", [])
                            crops = crop_and_save_bboxes(
                                processed_img,
                                words,
                                page_number=p.get("page", page_idx + 1),
                                source_name=path_obj.stem,
                            )
                            latest_ann, _ = save_annotated_bboxes_image(
                                processed_img,
                                words,
                                page_number=p.get("page", page_idx + 1),
                                source_name=path_obj.stem,
                            )
                            if crops:
                                print(
                                    f" [BOUNDING BOX] Trang {page_idx + 1}: Đã tách {len(crops)} box -> {crops[0].parent}"
                                )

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
        self,
        results: Any,
        fallback_page_number: int | None = None,
        image_width: float | None = None,
        image_height: float | None = None,
    ) -> list[dict[str, Any]]:
        pages: list[dict[str, Any]] = []
        for fallback_index, result in enumerate(results):
            data = self._result_data(result)
            page_index = data.get("page_index")
            if fallback_page_number is not None:
                page_number = fallback_page_number
            elif (
                isinstance(page_index, int)
                and not isinstance(page_index, bool)
                and page_index >= 0
            ):
                page_number = page_index + 1
            else:
                page_number = fallback_index + 1

            width, height = self._page_dimensions(data)
            if width is None and image_width is not None:
                width = image_width
            if height is None and image_height is not None:
                height = image_height

            raw_texts = [str(text) for text in data.get("rec_texts") or []]
            scores = [_confidence(score) for score in data.get("rec_scores") or []]
            box_values = data.get("dt_polys")
            if box_values is None:
                box_values = data.get("rec_polys")
            if box_values is None:
                box_values = data.get("rec_boxes")
            raw_boxes = list(box_values) if box_values is not None else []

            if (width is None or height is None) and raw_boxes:
                all_x: list[float] = []
                all_y: list[float] = []
                for box in raw_boxes:
                    to_list = getattr(box, "tolist", None)
                    b_pts = to_list() if callable(to_list) else box
                    if isinstance(b_pts, Sequence):
                        for pt in b_pts:
                            if (
                                isinstance(pt, Sequence)
                                and len(pt) >= 2
                                and isinstance(pt[0], Real)
                                and isinstance(pt[1], Real)
                            ):
                                all_x.append(float(pt[0]))
                                all_y.append(float(pt[1]))
                if all_x and all_y:
                    width = width or (max(all_x) + 10.0)
                    height = height or (max(max_y) + 10.0 if (max_y := all_y) else 100.0)

            recognized_confidences: list[float] = []
            words: list[dict[str, Any]] = []
            discarded_line_count = 0

            for index, raw_text in enumerate(raw_texts):
                recognized_text = raw_text.strip()
                if not recognized_text:
                    continue

                line_confidence = scores[index] if index < len(scores) else None
                if line_confidence is not None:
                    recognized_confidences.append(line_confidence)
                    if line_confidence < self._min_line_confidence:
                        discarded_line_count += 1
                        continue

                normalized_text = normalize_vietnamese_text(recognized_text)
                word: dict[str, Any] = {"text": normalized_text}
                if line_confidence is not None:
                    word["confidence"] = line_confidence
                if index < len(raw_boxes):
                    bbox = self._normalized_bbox(
                        raw_boxes[index], width, height, page_number
                    )
                    if bbox is not None:
                        word["bbox"] = bbox
                words.append(word)

            raw_page_text = _reconstruct_spatial_layout(words)
            page: dict[str, Any] = {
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
            if discarded_line_count > 0:
                page["discardedLineCount"] = discarded_line_count
            pages.append(page)

        return pages

    def _get_predictor(self) -> OcrPredictor:
        if self._predictor is None:
            from paddleocr import PaddleOCR

            variant = os.getenv("OCR_MODEL_VARIANT", "small").strip().lower()
            if variant not in self._MODEL_VARIANTS:
                allowed = ", ".join(sorted(self._MODEL_VARIANTS))
                raise ValueError(f"OCR_MODEL_VARIANT must be one of: {allowed}")
            unclip_ratio = float(os.getenv("OCR_UNCLIP_RATIO", "1.5"))
            options: dict[str, Any] = {
                "device": os.getenv("OCR_DEVICE", "cpu").strip() or "cpu",
                "use_doc_orientation_classify": False,
                "use_doc_unwarping": False,
                "use_textline_orientation": False,
                "enable_mkldnn": _environment_flag("OCR_ENABLE_MKLDNN", False),
                "cpu_threads": int(os.getenv("OCR_CPU_THREADS", "4")),
                "text_det_unclip_ratio": unclip_ratio,
            }
            if variant != "auto":
                options["text_detection_model_name"] = f"PP-OCRv6_{variant}_det"
                options["text_recognition_model_name"] = f"PP-OCRv6_{variant}_rec"
            self._predictor = PaddleOCR(**options)
        return self._predictor

    @staticmethod
    def _result_data(result: Any) -> Mapping[str, Any]:
        if isinstance(result, Mapping):
            return result
        payload = getattr(result, "json", None)
        if isinstance(payload, Mapping):
            return payload
        payload = getattr(result, "res", None)
        if isinstance(payload, Mapping):
            return payload
        return {}

    @staticmethod
    def _page_dimensions(
        data: Mapping[str, Any],
    ) -> tuple[float | None, float | None]:
        preprocessor_result = data.get("doc_preprocessor_res")
        if not isinstance(preprocessor_result, Mapping):
            return None, None
        output_image = preprocessor_result.get("output_img")
        height = getattr(output_image, "shape", [None, None])[0]
        width = getattr(output_image, "shape", [None, None, None])[1]
        numeric_height = float(height) if isinstance(height, (int, float)) else None
        numeric_width = float(width) if isinstance(width, (int, float)) else None
        return numeric_width, numeric_height

    @staticmethod
    def _normalized_bbox(
        raw_box: Any,
        width: float | None,
        height: float | None,
        page_number: int,
    ) -> dict[str, Any] | None:
        if width is None or height is None:
            return None
        to_list = getattr(raw_box, "tolist", None)
        if callable(to_list):
            raw_box = to_list()
        if not isinstance(raw_box, Sequence) or isinstance(raw_box, (str, bytes)):
            return None

        coordinates: list[tuple[float, float]] = []
        if len(raw_box) >= 4 and all(
            isinstance(value, Real) and not isinstance(value, bool)
            for value in raw_box[:4]
        ):
            coordinates = [
                (float(raw_box[0]), float(raw_box[1])),
                (float(raw_box[2]), float(raw_box[3])),
            ]
        elif len(raw_box) >= 4 and all(
            isinstance(item, Sequence)
            and len(item) >= 2
            and isinstance(item[0], Real)
            and isinstance(item[1], Real)
            and not isinstance(item[0], bool)
            and not isinstance(item[1], bool)
            for item in raw_box[:4]
        ):
            coordinates = [
                (float(point[0]), float(point[1])) for point in raw_box[:4]
            ]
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

    def _apply_vietocr_refinement(
        self, image: Any, page: dict[str, Any]
    ) -> None:
        engine = os.getenv("OCR_RECOGNITION_ENGINE", "paddle").strip().lower()
        if engine not in {"vietocr", "hybrid"}:
            return

        words = page.get("words", [])
        if not words:
            return

        try:
            import cv2

            from src.image.storage import _tight_crop_box
            from src.parsers.vietocr import VietOcrPredictor

            if self._vietocr_predictor is None:
                self._vietocr_predictor = VietOcrPredictor()

            h, w = image.shape[:2]
            crops_to_predict: list[np.ndarray] = []
            target_words: list[dict[str, Any]] = []

            for word in words:
                bbox = word.get("bbox")
                if not bbox or not isinstance(bbox, dict):
                    continue

                ymin = max(0, min(h - 1, int(bbox.get("ymin", 0.0) * h)))
                xmin = max(0, min(w - 1, int(bbox.get("xmin", 0.0) * w)))
                ymax = max(ymin + 1, min(h, int(bbox.get("ymax", 1.0) * h)))
                xmax = max(xmin + 1, min(w, int(bbox.get("xmax", 1.0) * w)))

                cropped = image[ymin:ymax, xmin:xmax]
                if cropped.size == 0:
                    continue

                cropped = _tight_crop_box(cropped, margin=1)

                ch, cw = cropped.shape[:2]
                if ch > cw * 1.2:
                    cropped = cv2.rotate(cropped, cv2.ROTATE_90_COUNTERCLOCKWISE)

                padded = cv2.copyMakeBorder(
                    cropped, 5, 5, 10, 10, cv2.BORDER_CONSTANT, value=[255, 255, 255]
                )

                crops_to_predict.append(padded)
                target_words.append(word)

            if crops_to_predict:
                viet_texts = self._vietocr_predictor.predict_crops_batch(crops_to_predict)
                refined_count = 0
                for w_obj, txt in zip(target_words, viet_texts):
                    if txt:
                        w_obj["text"] = txt
                        refined_count += 1

                if refined_count > 0:
                    page["text"] = normalize_vietnamese_text(_reconstruct_spatial_layout(words))
                    safe_print(
                        f" [VietOCR Engine] Đã nhận diện lại {refined_count} khung chữ với VietOCR (Batch)."
                    )
        except Exception as err:
            print(f"[PaddleOcrParser] VietOCR recognition notice: {err}")
