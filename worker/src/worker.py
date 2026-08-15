"""Standalone document-extraction worker with an explicit backend transport seam."""

from __future__ import annotations

import os
import threading
import time
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any, Dict, Optional, Protocol

import requests
from dotenv import load_dotenv

from src.classifiers.global_candidate_classifier import GlobalCandidateClassifier
from src.confidence.multi_factor import MultiFactorQualityCalculator
from src.evaluator.digital_quality import DigitalQualityEvaluator
from src.extractors.primitives import FieldPrimitivesExtractor
from src.parsers.paddleocr_parser import PaddleOcrParser
from src.parsers.pymupdf_parser import PyMuPDFParser

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

# Default published catalog definition used until the backend exposes catalog snapshots to workers.
DEFAULT_IELTS_DEF = {
    "definitionId": "IELTS",
    "version": 3,
    "category": "ENGLISH_CERTIFICATE",
    "status": "PUBLISHED",
    "classificationProfile": {
        "id": "IELTS_CLASS_V3",
        "version": 3,
        "hash": "sha256_class_v3",
        "requiredPatterns": [],
        "indicatorPatterns": [
            {"pattern": "IELTS", "weight": 0.45},
            {"pattern": "ENGLISH LANGUAGE TESTING SYSTEM", "weight": 0.45},
            {"pattern": "Test Report Form", "weight": 0.25},
            {"pattern": "Test Results", "weight": 0.10},
            {"pattern": "Overall Band Score", "weight": 0.20},
            {"pattern": "Listening", "weight": 0.05},
            {"pattern": "Reading", "weight": 0.05},
        ],
        "negativePatterns": [{"pattern": "TOEIC", "penalty": 0.80}],
        "threshold": 0.85,
        "margin": 0.15,
    },
    "fields": [
        {
            "key": "candidate_name",
            "type": "string",
            "required": True,
            "strategy": "nearest_right",
            "anchors": ["Candidate Name", "Family Name", "Name"],
        },
        {
            "key": "overall_score",
            "type": "decimal",
            "required": True,
            "strategy": "nearest_right",
            "anchors": ["Overall Band Score", "Overall Score", "Overall"],
            "validation": {"min": 0, "max": 9, "step": 0.5},
        },
        {
            "key": "listening_score",
            "type": "decimal",
            "required": False,
            "strategy": "nearest_right",
            "anchors": ["Listening"],
            "validation": {"min": 0, "max": 9, "step": 0.5},
        },
        {
            "key": "reading_score",
            "type": "decimal",
            "required": False,
            "strategy": "nearest_right",
            "anchors": ["Reading"],
            "validation": {"min": 0, "max": 9, "step": 0.5},
        },
        {
            "key": "writing_score",
            "type": "decimal",
            "required": False,
            "strategy": "nearest_right",
            "anchors": ["Writing"],
            "validation": {"min": 0, "max": 9, "step": 0.5},
        },
        {
            "key": "speaking_score",
            "type": "decimal",
            "required": False,
            "strategy": "nearest_right",
            "anchors": ["Speaking"],
            "validation": {"min": 0, "max": 9, "step": 0.5},
        },
        {
            "key": "level",
            "type": "enum",
            "required": False,
            "strategy": "nearest_right",
            "anchors": ["CEFR Level", "CEFR"],
            "validation": {"allowed_values": ["A1", "A2", "B1", "B2", "C1", "C2"]},
        },
    ],
    "verificationPolicy": {
        "id": "IELTS_VERIFY_V1",
        "version": 1,
        "hash": "sha256_verify_v1",
        "mode": "AUTO_IF_CONFIDENT",
        "requiredQualityScore": 0.90,
        "identityMatch": "REQUIRED",
    },
    "identityPolicy": {
        "id": "IELTS_IDENTITY_V1",
        "version": 1,
        "hash": "sha256_identity_v1",
        "requiredEvidence": [{"type": "NAME", "match": "NORMALIZED"}],
    },
}


class BackendGateway(Protocol):
    def acquire_job(self, job_id: Optional[str] = None) -> Optional[Dict[str, Any]]: ...

    def fetch_source(self, job_id: str, lease_token: str) -> bytes: ...

    def heartbeat(self, job_id: str, lease_token: str) -> None: ...

    def complete_job(self, job_id: str, payload: Dict[str, Any]) -> None: ...

    def fail_job(self, job_id: str, payload: Dict[str, Any]) -> None: ...


class ExtractionPipeline(Protocol):
    def extract(self, source_path: Path) -> Dict[str, Any]: ...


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


class IeltsExtractionPipeline:
    """Current extraction pipeline; transport and lease concerns stay outside this class."""

    def __init__(
        self,
        native_parser: Optional[LayoutParser] = None,
        ocr_parser: Optional[OcrParser] = None,
    ):
        self.native_parser = native_parser or PyMuPDFParser()
        self.ocr_parser = ocr_parser or PaddleOcrParser()

    def extract(self, source_path: Path) -> Dict[str, Any]:
        pages_layout = self.native_parser.extract_layout(str(source_path))
        full_text = "\n".join(page["text"] for page in pages_layout)
        digital_quality = DigitalQualityEvaluator.evaluate_page_text(full_text)
        warnings: list[str] = []
        used_ocr = False

        if not digital_quality["is_digital"]:
            try:
                ocr_layout = self.ocr_parser.extract_layout(source_path)
                ocr_text = "\n".join(page["text"] for page in ocr_layout)
                if ocr_text.strip():
                    pages_layout = ocr_layout
                    full_text = ocr_text
                    used_ocr = True
                else:
                    warnings.append("OCR không nhận diện được nội dung trong tệp minh chứng.")
            except Exception:
                warnings.append("OCR tạm thời không khả dụng; vui lòng kiểm tra và nhập dữ liệu thủ công.")

        classification = GlobalCandidateClassifier.classify(full_text, [DEFAULT_IELTS_DEF])
        if classification["result"] != "MATCH":
            return {
                "finalStatus": "NEEDS_REVIEW",
                "classificationResult": classification["result"],
                "candidates": classification["candidates"],
                "fields": [],
                "warnings": warnings + [
                    f"Tài liệu không khớp định nghĩa đã công bố ({classification['result']})."
                ],
                "pipelineVersion": "3.0.0",
            }

        fields = [
            FieldPrimitivesExtractor.extract_field(field, full_text, pages_layout)
            for field in DEFAULT_IELTS_DEF["fields"]
        ]
        if used_ocr:
            for field in fields:
                for provenance in field["provenance"]:
                    provenance["method"] = "OCR"
        overall_quality = MultiFactorQualityCalculator.calculate_overall(fields)
        passes_gates = MultiFactorQualityCalculator.passes_critical_gates(
            fields, ["candidate_name", "overall_score"]
        )
        final_status = (
            "COMPLETED" if overall_quality >= 0.90 and passes_gates else "NEEDS_REVIEW"
        )
        return {
            "finalStatus": final_status,
            "classificationResult": "MATCH",
            "candidates": classification["candidates"],
            "selectedDefinitionId": DEFAULT_IELTS_DEF["definitionId"],
            "selectedDefinitionVersion": DEFAULT_IELTS_DEF["version"],
            "fields": fields,
            "warnings": warnings
            if passes_gates
            else warnings + ["Độ tin cậy trích xuất dưới ngưỡng 90%."],
            "overallConfidence": overall_quality,
            "pipelineVersion": "3.0.0",
        }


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
        self.pipeline = pipeline or IeltsExtractionPipeline()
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
            result = self.pipeline.extract(temp_path)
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


if __name__ == "__main__":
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
