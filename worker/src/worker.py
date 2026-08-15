"""
Standalone Python Worker Daemon for Document Extraction Engine.
"""
import os
import sys
import time
import requests
from typing import Dict, Any, Optional

from src.evaluator.digital_quality import DigitalQualityEvaluator
from src.parsers.pymupdf_parser import PyMuPDFParser
from src.classifiers.global_candidate_classifier import GlobalCandidateClassifier
from src.extractors.primitives import FieldPrimitivesExtractor
from src.confidence.multi_factor import MultiFactorQualityCalculator
from src.identity.identity_resolver import IdentityResolver

# Default published catalog definitions fallback
DEFAULT_IELTS_DEF = {
    "definitionId": "IELTS",
    "version": 1,
    "category": "ENGLISH_CERTIFICATE",
    "status": "PUBLISHED",
    "classificationProfile": {
        "id": "IELTS_CLASS_V1",
        "version": 1,
        "hash": "sha256_class_v1",
        "requiredPatterns": [{"pattern": "ENGLISH LANGUAGE TESTING SYSTEM", "weight": 0.45, "region": "top_30_percent"}],
        "indicatorPatterns": [
            {"pattern": "Test Report Form", "weight": 0.25},
            {"pattern": "Overall Band Score", "weight": 0.20},
            {"pattern": "Listening", "weight": 0.05},
            {"pattern": "Reading", "weight": 0.05}
        ],
        "negativePatterns": [{"pattern": "TOEIC", "penalty": 0.80}],
        "threshold": 0.85,
        "margin": 0.15
    },
    "fields": [
        {"key": "candidate_name", "type": "string", "required": True, "strategy": "nearest_right", "anchors": ["Candidate Name", "Name"]},
        {"key": "overall_score", "type": "decimal", "required": True, "strategy": "nearest_right", "anchors": ["Overall Band Score", "Overall Score"], "validation": {"min": 0, "max": 9, "step": 0.5}},
        {"key": "listening_score", "type": "decimal", "required": False, "strategy": "nearest_right", "anchors": ["Listening"], "validation": {"min": 0, "max": 9, "step": 0.5}},
        {"key": "reading_score", "type": "decimal", "required": False, "strategy": "nearest_right", "anchors": ["Reading"], "validation": {"min": 0, "max": 9, "step": 0.5}},
        {"key": "writing_score", "type": "decimal", "required": False, "strategy": "nearest_right", "anchors": ["Writing"], "validation": {"min": 0, "max": 9, "step": 0.5}},
        {"key": "speaking_score", "type": "decimal", "required": False, "strategy": "nearest_right", "anchors": ["Speaking"], "validation": {"min": 0, "max": 9, "step": 0.5}}
    ],
    "verificationPolicy": {
        "id": "IELTS_VERIFY_V1",
        "version": 1,
        "hash": "sha256_verify_v1",
        "mode": "AUTO_IF_CONFIDENT",
        "requiredQualityScore": 0.90,
        "identityMatch": "REQUIRED"
    },
    "identityPolicy": {
        "id": "IELTS_IDENTITY_V1",
        "version": 1,
        "hash": "sha256_identity_v1",
        "requiredEvidence": [{"type": "NAME", "match": "NORMALIZED"}]
    }
}

class ExtractionWorker:
    def __init__(self, backend_url: Optional[str] = None, worker_id: Optional[str] = None):
        resolved_backend_url = backend_url or os.getenv("BACKEND_URL", "http://localhost:3000")
        self.backend_url = resolved_backend_url.rstrip("/")
        if not self.backend_url.endswith("/api"):
            self.backend_url = f"{self.backend_url}/api"
        self.worker_id = worker_id or os.getenv("EXTRACTION_WORKER_ID", "python_worker_01")
        self.headers = {
            "Content-Type": "application/json",
            "X-Extraction-Worker-Key": os.getenv("EXTRACTION_WORKER_SECRET", "dev-worker-secret"),
        }

    def acquire_job(self) -> Optional[Dict[str, Any]]:
        url = f"{self.backend_url}/internal/extraction-worker/acquire"
        try:
            resp = requests.post(url, json={"workerId": self.worker_id}, headers=self.headers, timeout=10)
            if resp.status_code == 200 and resp.json():
                return resp.json()
        except Exception as e:
            print(f"[Worker] Error acquiring job: {e}")
        return None

    def fetch_source(self, job_id: str, lease_token: str) -> Optional[bytes]:
        url = f"{self.backend_url}/internal/extraction-worker/{job_id}/source"
        try:
            resp = requests.post(url, json={"workerId": self.worker_id, "leaseToken": lease_token}, headers=self.headers, timeout=15)
            if resp.status_code == 200:
                return resp.content
        except Exception as e:
            print(f"[Worker] Error fetching source for {job_id}: {e}")
        return None

    def complete_job(self, job_id: str, payload: Dict[str, Any]):
        url = f"{self.backend_url}/internal/extraction-worker/{job_id}/complete"
        try:
            resp = requests.post(url, json=payload, headers=self.headers, timeout=10)
            print(f"[Worker] Complete job {job_id} -> status {resp.status_code}")
        except Exception as e:
            print(f"[Worker] Error posting complete for {job_id}: {e}")

    def fail_job(self, job_id: str, lease_token: str, code: str, safe_msg: str, category: str = "TRANSIENT"):
        url = f"{self.backend_url}/internal/extraction-worker/{job_id}/fail"
        payload = {
            "workerId": self.worker_id,
            "leaseToken": lease_token,
            "code": code,
            "category": category,
            "safeMessage": safe_msg,
            "retryable": category == "TRANSIENT"
        }
        try:
            requests.post(url, json=payload, headers=self.headers, timeout=10)
        except Exception as e:
            print(f"[Worker] Error posting fail for {job_id}: {e}")

    def process_job(self, job: Dict[str, Any]):
        job_id = job["id"]
        lease_token = job["leaseToken"]
        print(f"[Worker] Processing job {job_id}...")

        # 1. Fetch file content
        source_bytes = self.fetch_source(job_id, lease_token)
        if not source_bytes:
            self.fail_job(job_id, lease_token, "FILE_FETCH_ERROR", "Không thể tải file nguồn.", category="PERMANENT")
            return

        # Write temp file
        tmp_path = f"/tmp/{job_id}.pdf" if os.name != "nt" else f"temp_{job_id}.pdf"
        try:
            with open(tmp_path, "wb") as f:
                f.write(source_bytes)

            # 2. Extract Layout Graph & Digital Quality
            pages_layout = PyMuPDFParser.extract_layout(tmp_path)
            full_text = "\n".join([p["text"] for p in pages_layout])

            quality = DigitalQualityEvaluator.evaluate_page_text(full_text)

            # 3. Global Classification
            catalog = [DEFAULT_IELTS_DEF]
            class_res = GlobalCandidateClassifier.classify(full_text, catalog)

            if class_res["result"] != "MATCH":
                # UNKNOWN / AMBIGUOUS -> Complete with NEEDS_REVIEW
                self.complete_job(job_id, {
                    "workerId": self.worker_id,
                    "leaseToken": lease_token,
                    "finalStatus": "NEEDS_REVIEW",
                    "classificationResult": class_res["result"],
                    "candidates": class_res["candidates"],
                    "fields": [],
                    "warnings": [f"Tài liệu không khớp định nghĩa chuẩn ({class_res['result']})."],
                    "pipelineVersion": "3.0.0"
                })
                return

            # 4. Extract Primitives for matched definition
            matched_def = DEFAULT_IELTS_DEF
            fields_out = []
            for f_def in matched_def["fields"]:
                field_res = FieldPrimitivesExtractor.extract_field(f_def, full_text, pages_layout)
                fields_out.append(field_res)

            overall_quality = MultiFactorQualityCalculator.calculate_overall(fields_out)
            passes_gates = MultiFactorQualityCalculator.passes_critical_gates(fields_out, ["candidate_name", "overall_score"])

            final_status = "COMPLETED" if (overall_quality >= 0.90 and passes_gates) else "NEEDS_REVIEW"

            self.complete_job(job_id, {
                "workerId": self.worker_id,
                "leaseToken": lease_token,
                "finalStatus": final_status,
                "classificationResult": "MATCH",
                "candidates": class_res["candidates"],
                "selectedDefinitionId": matched_def["definitionId"],
                "selectedDefinitionVersion": matched_def["version"],
                "definitionHash": "sha256_ielts_v1",
                "fields": fields_out,
                "warnings": [] if passes_gates else ["Độ tin cậy trích xuất dưới ngưỡng 90%."],
                "overallConfidence": overall_quality,
                "pipelineVersion": "3.0.0"
            })

        finally:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass

    def run_once(self):
        job = self.acquire_job()
        if job:
            self.process_job(job)
            return True
        return False

    def run_forever(self, poll_interval_seconds: float = 2.0):
        while True:
            if not self.run_once():
                time.sleep(poll_interval_seconds)

if __name__ == "__main__":
    worker = ExtractionWorker()
    poll_interval = float(os.getenv("EXTRACTION_POLL_INTERVAL_SECONDS", "2"))
    print(f"Worker initialized. Polling {worker.backend_url} every {poll_interval:g}s.")
    try:
        worker.run_forever(poll_interval)
    except KeyboardInterrupt:
        print("Worker stopped.")
