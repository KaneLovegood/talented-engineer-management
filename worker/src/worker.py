"""Standalone document-extraction worker with an explicit backend transport seam."""

from __future__ import annotations

import json
import os
import threading
import time
from math import isfinite
from numbers import Real
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any, Dict, Optional, Protocol

import requests
from dotenv import load_dotenv

from src.classifiers.achievement_type_classifier import AchievementTypeClassifier
from src.classifiers.global_candidate_classifier import GlobalCandidateClassifier
from src.confidence.multi_factor import MultiFactorQualityCalculator
from src.extractors.generic_achievement import GenericAchievementExtractor
from src.extractors.primitives import FieldPrimitivesExtractor
from src.parsers.hybrid_document_parser import HybridDocumentParser
from src.parsers.paddleocr_parser import PaddleOcrParser
from src.parsers.pymupdf_parser import PyMuPDFParser

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

class BackendGateway(Protocol):
    def acquire_job(self, job_id: Optional[str] = None) -> Optional[Dict[str, Any]]: ...

    def fetch_source(self, job_id: str, lease_token: str) -> bytes: ...

    def heartbeat(self, job_id: str, lease_token: str) -> None: ...

    def complete_job(self, job_id: str, payload: Dict[str, Any]) -> None: ...

    def fail_job(self, job_id: str, payload: Dict[str, Any]) -> None: ...


class ExtractionPipeline(Protocol):
    def extract(
        self,
        source_path: Path,
        extraction_input: Dict[str, Any],
    ) -> Dict[str, Any]: ...


class LayoutParser(Protocol):
    def extract_layout(self, source_path: str) -> list[Dict[str, Any]]: ...


class OcrParser(Protocol):
    def extract_layout(self, source_path: Path) -> list[Dict[str, Any]]: ...


class RequestsBackendGateway:
    """HTTP adapter for the backend's lease-based worker interface."""

    def __init__(self, backend_url: str, worker_id: str):
        normalized = backend_url.rstrip("/")
        self.backend_url = normalized if normalized.endswith("/api") else f"{normalized}/api"
        self.worker_id = worker_id
        self.headers = {
            "Content-Type": "application/json",
            "X-Extraction-Worker-Key": os.getenv(
                "EXTRACTION_WORKER_SECRET", "dev-worker-secret"
            ),
        }

    def acquire_job(self, job_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
        try:
            endpoint = (
                f"{self.backend_url}/internal/extraction-worker/{job_id}/acquire"
                if job_id
                else f"{self.backend_url}/internal/extraction-worker/acquire"
            )
            response = requests.post(
                endpoint,
                json={"workerId": self.worker_id},
                headers=self.headers,
                timeout=10,
            )
            response.raise_for_status()
            if not response.content:
                return None
            payload = response.json()
            return payload if payload else None
        except requests.RequestException as error:
            if job_id:
                raise
            print(f"[Worker] Acquire request failed: {error}")
            return None

    def fetch_source(self, job_id: str, lease_token: str) -> bytes:
        response = requests.post(
            f"{self.backend_url}/internal/extraction-worker/{job_id}/source",
            json={"workerId": self.worker_id, "leaseToken": lease_token},
            headers=self.headers,
            timeout=30,
        )
        response.raise_for_status()
        return response.content

    def heartbeat(self, job_id: str, lease_token: str) -> None:
        response = requests.post(
            f"{self.backend_url}/internal/extraction-worker/{job_id}/heartbeat",
            json={"workerId": self.worker_id, "leaseToken": lease_token},
            headers=self.headers,
            timeout=10,
        )
        response.raise_for_status()

    def complete_job(self, job_id: str, payload: Dict[str, Any]) -> None:
        response = requests.post(
            f"{self.backend_url}/internal/extraction-worker/{job_id}/complete",
            json=payload,
            headers=self.headers,
            timeout=30,
        )
        response.raise_for_status()

    def fail_job(self, job_id: str, payload: Dict[str, Any]) -> None:
        response = requests.post(
            f"{self.backend_url}/internal/extraction-worker/{job_id}/fail",
            json=payload,
            headers=self.headers,
            timeout=10,
        )
        response.raise_for_status()


def _dump_extracted_text(full_text: str, source_hint: str = "") -> None:
    try:
        output_dir = Path(__file__).resolve().parents[1] / "extracted_texts"
        output_dir.mkdir(parents=True, exist_ok=True)

        latest_file = output_dir / "latest_extracted_text.txt"
        latest_file.write_text(full_text, encoding="utf-8")

        timestamp = time.strftime("%Y%m%d_%H%M%S")
        history_file = output_dir / f"extracted_{timestamp}.txt"
        history_file.write_text(full_text, encoding="utf-8")

        print("\n" + "=" * 50)
        print(" [WORKER OCR OUTPUT] NỘI DUNG ĐỌC ĐƯỢC:")
        print("=" * 50)
        print(full_text if full_text.strip() else "[RỖNG / KHÔNG TÌM THẤY TEXT]")
        print("=" * 50)
        print(f" [INFO] Đã lưu nội dung vào: {latest_file}\n")
    except Exception as error:
        print(f"[Worker] Không thể ghi debug txt file: {error}")


class CatalogExtractionPipeline:
    """Extract a document using the immutable catalog supplied with the job."""

    MAX_OCR_TEXT_CHARS_PER_PAGE = 20_000
    MAX_OCR_OUTPUT_PAGES = 100

    def __init__(
        self,
        native_parser: Optional[LayoutParser] = None,
        ocr_parser: Optional[OcrParser] = None,
        ocr_review_confidence: Optional[float] = None,
    ):
        self.native_parser = native_parser or PyMuPDFParser()
        self.ocr_parser = ocr_parser or PaddleOcrParser()
        review_confidence = (
            float(os.getenv("OCR_REVIEW_PAGE_CONFIDENCE", "0.75"))
            if ocr_review_confidence is None
            else ocr_review_confidence
        )
        self.document_parser = HybridDocumentParser(
            self.native_parser,
            self.ocr_parser,
            review_confidence,
        )

    def extract(
        self,
        source_path: Path,
        extraction_input: Dict[str, Any],
    ) -> Dict[str, Any]:
        parsed_document = self.document_parser.parse(source_path)
        pages_layout = parsed_document.pages_layout
        full_text = parsed_document.full_text
        _dump_extracted_text(full_text, str(source_path))
        warnings = list(parsed_document.warnings)
        ocr_output = self._build_ocr_output(parsed_document.ocr_pages_layout)

        catalog = extraction_input.get("catalog") or {}
        definitions = catalog.get("definitions") or []
        classification = GlobalCandidateClassifier.classify(full_text, definitions)
        if classification["result"] != "MATCH":
            achievement_types = extraction_input.get("achievementTypes") or []
            type_classification = AchievementTypeClassifier.classify(
                full_text, achievement_types
            )
            selected_type = AchievementTypeClassifier.selected_type(
                type_classification, achievement_types
            )
            fields = GenericAchievementExtractor.extract(
                full_text, pages_layout, selected_type
            )
            self._mark_ocr_provenance(fields, parsed_document.ocr_page_numbers)
            overall_quality = MultiFactorQualityCalculator.calculate_overall(fields)
            return {
                "finalStatus": "NEEDS_REVIEW",
                "classificationResult": type_classification["result"],
                "candidates": type_classification["candidates"],
                "selectedDefinitionId": None,
                "selectedDefinitionVersion": None,
                "selectedAchievementTypeId": type_classification.get(
                    "selectedAchievementTypeId"
                ),
                "definitionHash": None,
                "fields": fields,
                "warnings": warnings
                + [
                    "Không có định nghĩa tài liệu khớp hoàn toàn; dữ liệu tổng quát cần được kiểm tra."
                ],
                "overallConfidence": overall_quality,
                "ocrOutput": ocr_output,
                "pipelineVersion": "4.1.0",
            }

        selected_definition = next(
            definition
            for definition in definitions
            if definition.get("definitionId")
            == classification["selectedDefinitionId"]
            and definition.get("version", 1)
            == classification["selectedDefinitionVersion"]
        )
        definition_by_id = {
            definition.get("definitionId"): definition for definition in definitions
        }
        candidates = [
            {
                **candidate,
                "achievementTypeId": definition_by_id.get(
                    candidate.get("definitionId"), {}
                ).get("achievementTypeId"),
            }
            for candidate in classification["candidates"]
        ]
        configured_fields = [
            FieldPrimitivesExtractor.extract_field(field, full_text, pages_layout)
            for field in selected_definition.get("fields", [])
        ]
        selected_type = next(
            (
                item
                for item in extraction_input.get("achievementTypes") or []
                if item.get("id") == selected_definition.get("achievementTypeId")
            ),
            None,
        )
        generic_fields = GenericAchievementExtractor.extract(
            full_text, pages_layout, selected_type
        )
        field_by_key = {field["key"]: field for field in generic_fields}
        for field in configured_fields:
            generic_field = field_by_key.get(field["key"])
            if field.get("extractedValue") is not None or generic_field is None:
                field_by_key[field["key"]] = field
        fields = list(field_by_key.values())
        self._mark_ocr_provenance(fields, parsed_document.ocr_page_numbers)

        required_fields = [
            field["key"]
            for field in selected_definition.get("fields", [])
            if field.get("required")
        ]
        overall_quality = MultiFactorQualityCalculator.calculate_overall(configured_fields)
        passes_gates = MultiFactorQualityCalculator.passes_critical_gates(
            configured_fields, required_fields
        )
        identity_required = bool(
            selected_definition.get("identityPolicy", {}).get("requiredEvidence")
        ) or (
            selected_definition.get("verificationPolicy", {}).get("identityMatch")
            == "REQUIRED"
        )
        identity_verified = (
            extraction_input.get("identityVerification", {}).get("outcome") == "MATCH"
        )
        passes_identity_gate = not identity_required or identity_verified
        passes_ocr_gate = not parsed_document.requires_review
        required_quality = (
            selected_definition.get("verificationPolicy", {}).get(
                "requiredQualityScore", 0.9
            )
        )
        final_status = (
            "COMPLETED"
            if overall_quality >= required_quality
            and passes_gates
            and passes_identity_gate
            and passes_ocr_gate
            else "NEEDS_REVIEW"
        )
        result_warnings = list(warnings)
        if not passes_gates:
            result_warnings.append("Dữ liệu bắt buộc chưa đạt ngưỡng tin cậy.")
        if not passes_identity_gate:
            result_warnings.append(
                "Chưa có kết quả đối chiếu danh tính đạt yêu cầu; cần kiểm tra thủ công."
            )
        return {
            "finalStatus": final_status,
            "classificationResult": "MATCH",
            "candidates": candidates,
            "selectedDefinitionId": selected_definition["definitionId"],
            "selectedDefinitionVersion": selected_definition.get("version", 1),
            "selectedAchievementTypeId": selected_definition.get(
                "achievementTypeId"
            ),
            "definitionHash": selected_definition.get("definitionHash"),
            "fields": fields,
            "warnings": result_warnings,
            "overallConfidence": overall_quality,
            "ocrOutput": ocr_output,
            "pipelineVersion": "4.1.0",
        }

    @classmethod
    def _build_ocr_output(cls, pages_layout: list[Dict[str, Any]]) -> Dict[str, Any]:
        pages: list[Dict[str, Any]] = []
        ocr_pages = [page for page in pages_layout if page.get("sourceMethod") == "OCR"]
        for page in ocr_pages[: cls.MAX_OCR_OUTPUT_PAGES]:
            full_text = str(page.get("text") or "")
            confidence = page.get("averageConfidence")
            normalized_confidence = (
                float(confidence)
                if not isinstance(confidence, bool)
                and isinstance(confidence, Real)
                and isfinite(float(confidence))
                and 0.0 <= float(confidence) <= 1.0
                else None
            )
            discarded_line_count = page.get("discardedLineCount")
            pages.append(
                {
                    "averageConfidence": normalized_confidence,
                    "discardedLineCount": (
                        discarded_line_count
                        if isinstance(discarded_line_count, int)
                        and not isinstance(discarded_line_count, bool)
                        and discarded_line_count >= 0
                        else 0
                    ),
                    "page": int(page.get("page") or 1),
                    "text": full_text[: cls.MAX_OCR_TEXT_CHARS_PER_PAGE],
                    "truncated": len(full_text) > cls.MAX_OCR_TEXT_CHARS_PER_PAGE,
                }
            )
        return {
            "pages": pages,
            "truncated": len(ocr_pages) > cls.MAX_OCR_OUTPUT_PAGES,
        }

    @staticmethod
    def _mark_ocr_provenance(
        fields: list[Dict[str, Any]], ocr_page_numbers: frozenset[int]
    ) -> None:
        for field in fields:
            for provenance in field.get("provenance", []):
                if provenance.get("sourcePage") in ocr_page_numbers:
                    provenance["method"] = "OCR"


class LeaseHeartbeat:
    def __init__(
        self,
        backend: BackendGateway,
        job_id: str,
        lease_token: str,
        interval_seconds: float,
    ):
        self.backend = backend
        self.job_id = job_id
        self.lease_token = lease_token
        self.interval_seconds = interval_seconds
        self._stopped = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self.error: Optional[Exception] = None

    def start(self) -> None:
        self.backend.heartbeat(self.job_id, self.lease_token)
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stopped.set()
        if self._thread:
            self._thread.join(timeout=2)

    def _run(self) -> None:
        while not self._stopped.wait(self.interval_seconds):
            try:
                self.backend.heartbeat(self.job_id, self.lease_token)
            except Exception as error:  # The completion/failure call remains authoritative.
                self.error = error
                print(f"[Worker] Heartbeat failed for {self.job_id}: {error}")
                return


class EmptySourceError(RuntimeError):
    pass


class ExtractionWorker:
    def __init__(
        self,
        backend_url: Optional[str] = None,
        worker_id: Optional[str] = None,
        backend_gateway: Optional[BackendGateway] = None,
        pipeline: Optional[ExtractionPipeline] = None,
        temp_directory: Optional[Path] = None,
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

    def process_job(self, job: Dict[str, Any]) -> bool:
        job_id = job.get("id") or job.get("_id")
        lease_token = job.get("leaseToken")
        if not isinstance(job_id, str) or not job_id:
            raise ValueError("Acquired job is missing id")
        if not isinstance(lease_token, str) or not lease_token:
            raise ValueError("Acquired job is missing leaseToken")

        temp_path: Optional[Path] = None
        heartbeat: Optional[LeaseHeartbeat] = None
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
        extraction_input: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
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
    catalog_path: Optional[str | Path] = None,
    output_path: Optional[str | Path] = None,
    worker_id: str = "direct_worker",
) -> Dict[str, Any]:
    """Execute end-to-end document extraction on a single file."""
    print("\n" + "=" * 60)
    print(" [DIRECT WORKER] BẮT ĐẦU XỬ LÝ MINH CHỨNG TRỰC TIẾP")
    print("=" * 60)
    print(f" * Tệp nguồn:  {file_path.name}")
    print(f" * Đường dẫn:  {file_path}")
    print(f" * Dung lượng: {file_path.stat().st_size:,} bytes")
    print("=" * 60)

    extraction_input: Dict[str, Any] = {}
    if catalog_path:
        cat_file = Path(catalog_path).resolve()
        if cat_file.exists():
            with open(cat_file, "r", encoding="utf-8") as f:
                extraction_input = json.load(f)
            print(f" * Đã nạp cấu hình Catalog từ: {cat_file}")
        else:
            print(f" [CẢNH BÁO] Không tìm thấy file Catalog: {cat_file}")

    pipeline = CatalogExtractionPipeline()
    result = pipeline.extract(file_path, extraction_input)

    # In kết quả phân loại & bóc tách trường dữ liệu
    print("\n" + "=" * 60)
    print(" [DIRECT WORKER] KẾT QUẢ BÓC TÁCH & PHÂN LOẠI:")
    print("=" * 60)
    print(f" Trạng thái cuối:       {result.get('finalStatus')}")
    print(f" Kết quả phân loại:     {result.get('classificationResult')}")
    print(f" Định nghĩa khớp:       {result.get('selectedDefinitionId') or '[Không có]'}")
    print(f" Loại thành tích:       {result.get('selectedAchievementTypeId') or '[Chung / Generic]'}")
    overall_conf = result.get("overallConfidence")
    conf_label = f"{overall_conf:.2%}" if isinstance(overall_conf, (int, float)) else "N/A"
    print(f" Độ tin cậy tổng thể:   {conf_label}")
    print("-" * 60)
    print(" CÁC TRƯỜNG DỮ LIỆU ĐÃ TRÍCH XUẤT:")
    fields = result.get("fields", [])
    if fields:
        for idx, field in enumerate(fields, 1):
            key = field.get("key", "unknown")
            val = field.get("extractedValue")
            conf = field.get("confidence")
            conf_str = f"{conf:.2%}" if isinstance(conf, (int, float)) else "N/A"
            req_mark = " (Bắt buộc)" if field.get("required") else ""
            print(f"  {idx:2d}. {key:<22} : {str(val):<32} [Độ tin cậy: {conf_str}]{req_mark}")
    else:
        print("  [Không có trường dữ liệu nào được trích xuất]")

    warnings = result.get("warnings", [])
    if warnings:
        print("-" * 60)
        print(" CẢNH BÁO (WARNINGS):")
        for w in warnings:
            print(f"  ! {w}")

    # Ghi kết quả JSON
    output_dir = Path(__file__).resolve().parents[1] / "extracted_texts"
    output_dir.mkdir(parents=True, exist_ok=True)
    resolved_output_path = (
        Path(output_path)
        if output_path
        else output_dir / f"extraction_{file_path.stem}.json"
    )
    latest_output_path = output_dir / "latest_extraction_result.json"

    with open(resolved_output_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    with open(latest_output_path, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    print("=" * 60)
    print(f" [LƯU KẾT QUẢ JSON]: {resolved_output_path}")
    print("=" * 60 + "\n")

    return result


def run_direct_extraction(
    file_path: str | Path,
    catalog_path: Optional[str | Path] = None,
    output_path: Optional[str | Path] = None,
    worker_id: str = "direct_worker",
) -> Dict[str, Any] | list[Dict[str, Any]]:
    """Execute end-to-end document extraction directly on a local file or directory."""
    target_path = Path(file_path).resolve()
    if not target_path.exists():
        raise FileNotFoundError(f"Đường dẫn không tồn tại: {target_path}")

    SUPPORTED_EXTS = {".pdf", ".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"}

    if target_path.is_dir():
        files = sorted(
            [
                p
                for p in target_path.iterdir()
                if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS
            ]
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

        results: list[Dict[str, Any]] = []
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


if __name__ == "__main__":
    import argparse
    import sys

    # Set UTF-8 encoding for standard output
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

    args, unknown = parser.parse_known_args()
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
                from src.rabbitmq_runner import RabbitMqWorkerRunner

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
