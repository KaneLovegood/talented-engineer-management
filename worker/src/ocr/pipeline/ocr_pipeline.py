"""Full Adaptive OCR Pipeline with Quality Analysis, Routing, Fallback and Post-processing."""

from __future__ import annotations

import os
import cv2
import numpy as np
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

from src.ocr.analyzer.image_analyzer import ImageQualityAnalyzer, QualityReport
from src.ocr.pipeline.adaptive_selector import AdaptivePreprocessor
from src.ocr.scoring.result_evaluator import calculate_result_quality_score
from src.ocr.postprocess.vietnamese_normalizer import normalize_vietnamese_text


class AdaptiveOcrEngine:
    """Orchestrator for Adaptive Document OCR."""

    def __init__(
        self,
        predict_fn: Callable[[np.ndarray | str], List[Any]],
        format_results_fn: Callable[[List[Any]], List[Dict[str, Any]]],
        fallback_threshold: float = 0.82,
        enable_adaptive: bool = True,
        enable_fallback: bool = True,
    ):
        self._predict_fn = predict_fn
        self._format_results_fn = format_results_fn
        self._analyzer = ImageQualityAnalyzer()
        self._fallback_threshold = fallback_threshold
        self._enable_adaptive = enable_adaptive
        self._enable_fallback = enable_fallback

    def process_image(self, image: np.ndarray) -> tuple[List[Dict[str, Any]], QualityReport, float]:
        """
        Process an image through the adaptive pipeline:
        1. Analyze quality
        2. Apply recommended preprocessing
        3. Predict OCR
        4. Evaluate score -> Trigger fallback if score < threshold
        5. Post-process Vietnamese text
        """
        if image is None or image.size == 0:
            return [], self._analyzer.analyze(image), 0.0

        if not self._enable_adaptive:
            raw_results = self._predict_fn(image)
            pages = self._format_results_fn(raw_results)
            pages = self._apply_postprocess(pages)
            score = calculate_result_quality_score(pages)
            return pages, self._analyzer.analyze(image), score

        # 1. Quality Analysis
        report = self._analyzer.analyze(image)

        # 2. Primary Preprocessing
        preprocessed = AdaptivePreprocessor.preprocess(image, report)

        # 3. Primary OCR Run
        raw_results = self._predict_fn(preprocessed)
        pages = self._format_results_fn(raw_results)
        pages = self._apply_postprocess(pages)
        score = calculate_result_quality_score(pages)

        # 4. Fallback if confidence/score is low
        if self._enable_fallback and score < self._fallback_threshold:
            # Try difficult fallback pipeline
            fallback_img = AdaptivePreprocessor.preprocess(
                image, report, pipeline_override="difficult_fallback"
            )
            fallback_raw = self._predict_fn(fallback_img)
            fallback_pages = self._format_results_fn(fallback_raw)
            fallback_pages = self._apply_postprocess(fallback_pages)
            fallback_score = calculate_result_quality_score(fallback_pages)

            if fallback_score > score:
                return fallback_pages, report, fallback_score

        return pages, report, score

    @staticmethod
    def _apply_postprocess(pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Normalize Vietnamese text across all recognized words and page text."""
        for page in pages:
            words = page.get("words", [])
            for word in words:
                original_text = word.get("text", "")
                word["text"] = normalize_vietnamese_text(original_text)
            page["text"] = normalize_vietnamese_text(page.get("text", ""))
        return pages
