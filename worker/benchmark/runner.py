"""Benchmark runner to evaluate OCR pipelines against test datasets."""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path
from typing import Any, Dict, List

from benchmark.metrics import calculate_cer, calculate_wer, evaluate_batch


def run_benchmark(dataset_file: Path, output_file: Path | None = None) -> Dict[str, Any]:
    """
    Run evaluation on a JSON dataset file containing list of samples:
    [
        {"image": "path/to/img.jpg", "ground_truth": "...", "category": "blur"},
        ...
    ]
    """
    if not dataset_file.exists():
        raise FileNotFoundError(f"Dataset file not found: {dataset_file}")

    with open(dataset_file, "r", encoding="utf-8") as f:
        dataset = json.load(f)

    # Initialize parser
    from src.parsers.paddleocr_parser import PaddleOcrParser
    parser = PaddleOcrParser()

    category_results: Dict[str, List[tuple[str, str, float]]] = {}
    all_results: List[tuple[str, str, float]] = []

    for item in dataset:
        img_path = Path(item["image"])
        ground_truth = item.get("ground_truth", "")
        category = item.get("category", "general")

        if not img_path.exists():
            continue

        start_time = time.perf_counter()
        pages = parser.extract_layout(img_path)
        latency_ms = (time.perf_counter() - start_time) * 1000

        pred_text = "\n".join(p.get("text", "") for p in pages)

        sample_eval = (ground_truth, pred_text, latency_ms)
        all_results.append(sample_eval)

        if category not in category_results:
            category_results[category] = []
        category_results[category].append(sample_eval)

    overall_metrics = evaluate_batch(all_results)
    per_category_metrics = {
        cat: evaluate_batch(samples) for cat, samples in category_results.items()
    }

    report = {
        "dataset": str(dataset_file),
        "overall": overall_metrics,
        "categories": per_category_metrics,
    }

    if output_file:
        output_file.parent.mkdir(parents=True, exist_ok=True)
        with open(output_file, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2, ensure_ascii=False)

    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="OCR Benchmark Runner")
    parser.add_argument("--dataset", type=Path, required=True, help="Path to benchmark JSON dataset")
    parser.add_argument("--output", type=Path, default=None, help="Output JSON path")
    args = parser.parse_args()

    report = run_benchmark(args.dataset, args.output)
    print(json.dumps(report, indent=2, ensure_ascii=False))
