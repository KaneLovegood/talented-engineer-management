"""Worker lifecycle runner and direct local file/directory execution."""

from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

from src.adapters.http_gateway import (
    BackendGateway,
    EmptySourceError,
    LeaseHeartbeat,
    RequestsBackendGateway,
)
from src.pipeline.extraction import CatalogExtractionPipeline


class ExtractionWorker:
    """Acquires, executes, and reports extraction jobs."""

    def __init__(
        self,
        backend_url: str | None = None,
        worker_id: str | None = None,
        backend_gateway: BackendGateway | None = None,
        pipeline: CatalogExtractionPipeline | None = None,
        temp_directory: Path | None = None,
    ):
        self.worker_id = worker_id or os.getenv("EXTRACTION_WORKER_ID", "python_worker_01")
        resolved_backend_url = backend_url or os.getenv("BACKEND_URL", "http://localhost:3000")
        self.backend = backend_gateway or RequestsBackendGateway(
            resolved_backend_url, self.worker_id
        )
        self.backend_url = getattr(self.backend, "backend_url", resolved_backend_url.rstrip("/"))
        self.pipeline = pipeline or CatalogExtractionPipeline()
        self.temp_directory = Path(temp_directory) if temp_directory else None
        self.heartbeat_interval_seconds = float(
            os.getenv("EXTRACTION_HEARTBEAT_INTERVAL_SECONDS", "60")
        )

    def process_job(self, job: dict[str, Any]) -> bool:
        job_id = job.get("id") or job.get("_id")
        lease_token = job.get("leaseToken")
        if not isinstance(job_id, str) or not job_id:
            raise ValueError("Acquired job is missing id")
        if not isinstance(lease_token, str) or not lease_token:
            raise ValueError("Acquired job is missing leaseToken")

        temp_path: Path | None = None
        heartbeat: LeaseHeartbeat | None = None
        try:
            source = self.backend.fetch_source(job_id, lease_token)
            if not source:
                raise EmptySourceError("Source response was empty")

            with NamedTemporaryFile(
                delete=False,
                dir=self.temp_directory,
                prefix=f"extraction-{job_id}-",
                suffix=self._source_suffix(source),
            ) as temporary_file:
                temporary_file.write(source)
                temp_path = Path(temporary_file.name)

            heartbeat = LeaseHeartbeat(
                self.backend,
                job_id,
                lease_token,
                self.heartbeat_interval_seconds,
            )
            heartbeat.start()
            extraction_input = job.get("extractionInput")
            if not isinstance(extraction_input, dict):
                extraction_input = {}
            result = self.pipeline.extract(temp_path, extraction_input)
            heartbeat.stop()
            if heartbeat.error:
                raise RuntimeError("Extraction lease heartbeat failed") from heartbeat.error
            heartbeat = None
            self.backend.complete_job(
                job_id,
                {
                    "workerId": self.worker_id,
                    "leaseToken": lease_token,
                    **result,
                },
            )
            return True
        except Exception as error:
            print(f"[Worker] Processing failed for {job_id}: {error}")
            if heartbeat:
                heartbeat.stop()
            permanent_source_failure = isinstance(error, EmptySourceError)
            self.backend.fail_job(
                job_id,
                {
                    "workerId": self.worker_id,
                    "leaseToken": lease_token,
                    "code": (
                        "EXTRACTION_SOURCE_EMPTY"
                        if permanent_source_failure
                        else "EXTRACTION_PIPELINE_ERROR"
                    ),
                    "category": "PERMANENT" if permanent_source_failure else "TRANSIENT",
                    "safeMessage": (
                        "Tệp minh chứng không có dữ liệu."
                        if permanent_source_failure
                        else "Không thể xử lý tệp minh chứng."
                    ),
                    "retryable": not permanent_source_failure,
                },
            )
            return False
        finally:
            if temp_path:
                temp_path.unlink(missing_ok=True)

    def process_direct(
        self,
        source_path: Path | str,
        extraction_input: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        return self.pipeline.extract(Path(source_path), extraction_input or {})

    def run_once(self) -> bool:
        job = self.backend.acquire_job()
        if not job:
            return False
        self.process_job(job)
        return True

    def run_forever(self, poll_interval_seconds: float = 2.0) -> None:
        while True:
            if not self.run_once():
                time.sleep(poll_interval_seconds)

    @staticmethod
    def _source_suffix(source: bytes) -> str:
        if source.startswith(b"%PDF"):
            return ".pdf"
        if source.startswith(b"\x89PNG\r\n\x1a\n"):
            return ".png"
        if source.startswith(b"\xff\xd8\xff"):
            return ".jpg"
        return ".bin"


def _run_single_direct_extraction(
    file_path: Path,
    catalog_path: str | Path | None = None,
    output_path: str | Path | None = None,
    worker_id: str = "direct_worker",
) -> dict[str, Any]:
    """Execute end-to-end document extraction on a single file."""
    print("\n" + "=" * 60)
    print(" [DIRECT WORKER] BẮT ĐẦU XỬ LÝ MINH CHỨNG TRỰC TIẾP")
    print("=" * 60)
    print(f" * Tệp nguồn:  {file_path.name}")
    print(f" * Đường dẫn:  {file_path}")
    print(f" * Dung lượng: {file_path.stat().st_size:,} bytes")
    print("=" * 60)

    pipeline = CatalogExtractionPipeline()
    parsed_document = pipeline.document_parser.parse(file_path)
    full_text = parsed_document.full_text

    # Trích xuất toàn bộ danh sách dòng và Bounding Box
    lines: list[dict[str, Any]] = []
    line_counter = 1
    for page in parsed_document.pages_layout:
        page_num = page.get("page", 1)
        for word in page.get("words", []):
            lines.append(
                {
                    "index": line_counter,
                    "page": page_num,
                    "text": word.get("text", ""),
                    "confidence": word.get("confidence"),
                    "bbox": word.get("bbox"),
                }
            )
            line_counter += 1

    valid_confidences = [
        line["confidence"] for line in lines if isinstance(line.get("confidence"), (int, float))
    ]
    avg_conf = sum(valid_confidences) / len(valid_confidences) if valid_confidences else 0.0

    clean_result: dict[str, Any] = {
        "sourceFile": file_path.name,
        "totalLines": len(lines),
        "averageConfidence": round(avg_conf, 4),
        "fullText": full_text,
        "lines": lines,
    }

    # In kết quả OCR & Bounding Box gọn gàng
    print("\n" + "=" * 60)
    print(" [DIRECT WORKER] KẾT QUẢ OCR VÀ BOUNDING BOX:")
    print("=" * 60)
    print(f" * Tổng số dòng nhận diện : {len(lines)}")
    print(f" * Độ tin cậy OCR TB      : {avg_conf:.2%}")
    print("-" * 60)

    # Ghi kết quả TXT với tên <tên_ảnh>_box.txt trong worker/output/
    output_dir = Path(__file__).resolve().parents[1] / "output"
    output_dir.mkdir(parents=True, exist_ok=True)
    name_stem = file_path.stem
    txt_output_path = Path(output_path) if output_path else output_dir / f"{name_stem}_box.txt"

    txt_output_path.write_text(full_text, encoding="utf-8")

    from src.metrics.evaluator import evaluate_ocr_output

    metrics = evaluate_ocr_output(full_text, file_path, avg_confidence=avg_conf)

    print("=" * 60)
    print(" [ĐÁNH GIÁ ĐỘ CHÍNH XÁC OCR - ACCURACY METRICS]:")
    print("=" * 60)
    print(f" * Độ tin cậy OCR (Average Confidence) : {avg_conf:.2%}")

    if metrics.get("hasGroundTruth"):
        cer = metrics["cer"]
        wer = metrics["wer"]
        field_acc = metrics["fieldAccuracy"]
        print(f" * CER  (Character Error Rate - Tỷ lệ lỗi ký tự) : {cer['cer_percent']:.2f}% (Độ chính xác ký tự: {cer['char_accuracy_percent']:.2f}%)")
        print(f" * WER  (Word Error Rate - Tỷ lệ lỗi từ)      : {wer['wer_percent']:.2f}% (Độ chính xác từ: {wer['word_accuracy_percent']:.2f}%)")
        print(f" * Field-Level Accuracy (Độ chính xác từng dòng) : {field_acc['field_accuracy_percent']:.2f}% ({field_acc['matched_fields']}/{field_acc['total_fields']} dòng khớp 100%)")
        if "savedMetricsJson" in metrics:
            print(f" * Đã xuất báo cáo JSON đánh giá tại            : {metrics['savedMetricsJson']}")
    else:
        print(" * CER / WER / Field Accuracy                   : Chưa có tệp Ground Truth chuẩn")
        print(f"   -> Gợi ý: Tạo tệp '{name_stem}_gt.txt' cùng thư mục để tự động đo CER, WER & Field Accuracy!")

    print("=" * 60)
    print(f" [LƯU KẾT QUẢ TXT]: {txt_output_path}")
    print("=" * 60 + "\n")

    return clean_result


def run_direct_extraction(
    file_path: str | Path,
    catalog_path: str | Path | None = None,
    output_path: str | Path | None = None,
    worker_id: str = "direct_worker",
) -> dict[str, Any] | list[dict[str, Any]]:
    """Execute end-to-end document extraction directly on a local file or directory."""
    target_path = Path(file_path).resolve()
    if not target_path.exists():
        raise FileNotFoundError(f"Đường dẫn không tồn tại: {target_path}")

    SUPPORTED_EXTS = {".pdf", ".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"}

    if target_path.is_dir():
        files = sorted(
            [p for p in target_path.iterdir() if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS]
        )
        if not files:
            raise FileNotFoundError(
                f"Thư mục '{target_path}' không chứa tệp minh chứng hợp lệ nào ({', '.join(sorted(SUPPORTED_EXTS))})."
            )
        print("\n" + "=" * 60)
        print(f" [DIRECT WORKER] PHÁT HIỆN THƯ MỤC: {target_path}")
        print(f" * Tìm thấy {len(files)} tệp minh chứng hợp lệ:")
        for idx, f in enumerate(files, 1):
            print(f"   {idx}. {f.name}")
        print("=" * 60)

        results: list[dict[str, Any]] = []
        for idx, f in enumerate(files, 1):
            print(f"\n>>> [{idx}/{len(files)}] ĐANG XỬ LÝ TỆP: {f.name}")
            res = _run_single_direct_extraction(
                file_path=f,
                catalog_path=catalog_path,
                output_path=None,
                worker_id=worker_id,
            )
            results.append({"file": str(f), "result": res})
        return results

    return _run_single_direct_extraction(
        file_path=target_path,
        catalog_path=catalog_path,
        output_path=output_path,
        worker_id=worker_id,
    )


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(
        description="Talented Engineer Management OCR Extraction Worker"
    )
    parser.add_argument(
        "file",
        nargs="?",
        default=None,
        help="Đường dẫn tới tệp minh chứng (hình ảnh hoặc PDF) để xử lý trực tiếp",
    )
    parser.add_argument(
        "-i",
        "--input",
        dest="input_file",
        default=None,
        help="Đường dẫn tới tệp minh chứng (tùy chọn)",
    )
    parser.add_argument(
        "-c",
        "--catalog",
        dest="catalog_file",
        default=None,
        help="Đường dẫn tới tệp JSON Document Definitions Catalog (tùy chọn)",
    )
    parser.add_argument(
        "-o",
        "--output",
        dest="output_file",
        default=None,
        help="Đường dẫn tệp JSON để lưu kết quả trích xuất",
    )

    args, _ = parser.parse_known_args()
    target_file = args.input_file or args.file

    if target_file:
        try:
            run_direct_extraction(
                file_path=target_file,
                catalog_path=args.catalog_file,
                output_path=args.output_file,
            )
        except Exception as err:
            print(f"\n[LỖI TRÍCH XUẤT TRỰC TIẾP]: {err}")
            sys.exit(1)
    else:
        try:
            rabbitmq_url = os.getenv("RABBITMQ_URL", "").strip()
            if rabbitmq_url:
                from src.adapters.rabbitmq import RabbitMqWorkerRunner

                try:
                    RabbitMqWorkerRunner(
                        rabbitmq_url=rabbitmq_url,
                        backend_url=os.getenv("BACKEND_URL", "http://localhost:3000"),
                        worker_id=os.getenv("EXTRACTION_WORKER_ID", "python_worker_01"),
                    ).run_forever()
                except Exception as error:
                    print(f"[Worker] RabbitMQ unavailable; switching to HTTP polling: {error}")
                    worker = ExtractionWorker()
                    poll_interval = float(os.getenv("EXTRACTION_POLL_INTERVAL_SECONDS", "2"))
                    worker.run_forever(poll_interval)
            else:
                worker = ExtractionWorker()
                poll_interval = float(os.getenv("EXTRACTION_POLL_INTERVAL_SECONDS", "2"))
                print(f"Worker initialized. Polling {worker.backend_url} every {poll_interval:g}s.")
                worker.run_forever(poll_interval)
        except KeyboardInterrupt:
            print("Worker stopped.")
