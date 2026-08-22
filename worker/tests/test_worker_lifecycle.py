from pathlib import Path
from typing import Any, Dict, Optional

import pytest

from src.worker import ExtractionWorker


class FakeBackend:
    def __init__(self, job: Optional[Dict[str, Any]], source: bytes = b"%PDF-1.7 fake"):
        self.job = job
        self.source = source
        self.completed: list[tuple[str, Dict[str, Any]]] = []
        self.failed: list[tuple[str, Dict[str, Any]]] = []
        self.heartbeats: list[tuple[str, str]] = []

    def acquire_job(self) -> Optional[Dict[str, Any]]:
        return self.job

    def fetch_source(self, job_id: str, lease_token: str) -> bytes:
        assert job_id == "job-1"
        assert lease_token == "lease-1"
        return self.source

    def heartbeat(self, job_id: str, lease_token: str) -> None:
        self.heartbeats.append((job_id, lease_token))

    def complete_job(self, job_id: str, payload: Dict[str, Any]) -> None:
        self.completed.append((job_id, payload))

    def fail_job(self, job_id: str, payload: Dict[str, Any]) -> None:
        self.failed.append((job_id, payload))


class FakePipeline:
    def __init__(self, result: Optional[Dict[str, Any]] = None, error: Exception | None = None):
        self.result = result or {
            "finalStatus": "COMPLETED",
            "classificationResult": "MATCH",
            "candidates": [{"definitionId": "IELTS", "score": 0.95}],
            "fields": [],
            "warnings": [],
            "pipelineVersion": "3.0.0",
        }
        self.error = error
        self.paths: list[Path] = []

    def extract(
        self,
        source_path: Path,
        _extraction_input: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        self.paths.append(source_path)
        assert source_path.exists()
        if self.error:
            raise self.error
        return self.result


class InputAwarePipeline:
    def __init__(self):
        self.received_input: Optional[Dict[str, Any]] = None

    def extract(
        self,
        _source_path: Path,
        extraction_input: Dict[str, Any],
    ) -> Dict[str, Any]:
        self.received_input = extraction_input
        return {
            "finalStatus": "NEEDS_REVIEW",
            "classificationResult": "UNKNOWN",
            "candidates": [],
            "fields": [],
            "warnings": [],
            "pipelineVersion": "4.0.0",
        }


def test_run_once_completes_a_leased_job_and_removes_the_temp_file(tmp_path: Path):
    backend = FakeBackend({"id": "job-1", "leaseToken": "lease-1"})
    pipeline = FakePipeline()
    worker = ExtractionWorker(
        backend_gateway=backend,
        pipeline=pipeline,
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    assert worker.run_once() is True

    assert backend.heartbeats == [("job-1", "lease-1")]
    assert backend.failed == []
    assert backend.completed[0][0] == "job-1"
    assert backend.completed[0][1]["workerId"] == "worker-1"
    assert backend.completed[0][1]["leaseToken"] == "lease-1"
    assert pipeline.paths and not pipeline.paths[0].exists()


def test_pipeline_failure_reports_a_safe_retryable_error_and_cleans_up(tmp_path: Path):
    backend = FakeBackend({"_id": "job-1", "leaseToken": "lease-1"})
    pipeline = FakePipeline(error=RuntimeError("secret parser details"))
    worker = ExtractionWorker(
        backend_gateway=backend,
        pipeline=pipeline,
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    assert worker.run_once() is True

    assert backend.completed == []
    assert backend.failed[0][0] == "job-1"
    assert backend.failed[0][1] == {
        "workerId": "worker-1",
        "leaseToken": "lease-1",
        "code": "EXTRACTION_PIPELINE_ERROR",
        "category": "TRANSIENT",
        "safeMessage": "Không thể xử lý tệp minh chứng.",
        "retryable": True,
    }
    assert "secret parser details" not in str(backend.failed[0][1])
    assert pipeline.paths and not pipeline.paths[0].exists()


def test_run_once_returns_false_when_no_job_is_available(tmp_path: Path):
    worker = ExtractionWorker(
        backend_gateway=FakeBackend(None),
        pipeline=FakePipeline(),
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    assert worker.run_once() is False


def test_worker_passes_the_backend_extraction_input_to_the_pipeline(tmp_path: Path):
    extraction_input = {
        "catalog": {"snapshotId": "catalog-7", "hash": "hash-7", "definitions": []},
        "achievementTypes": [{"id": "type-1", "code": "GPA"}],
    }
    backend = FakeBackend(
        {
            "id": "job-1",
            "leaseToken": "lease-1",
            "extractionInput": extraction_input,
        }
    )
    pipeline = InputAwarePipeline()
    worker = ExtractionWorker(
        backend_gateway=backend,
        pipeline=pipeline,
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    assert worker.run_once() is True

    assert pipeline.received_input == extraction_input
    assert backend.failed == []
    assert backend.completed[0][1]["pipelineVersion"] == "4.0.0"


def test_empty_source_is_reported_as_a_permanent_failure(tmp_path: Path):
    backend = FakeBackend({"id": "job-1", "leaseToken": "lease-1"}, source=b"")
    worker = ExtractionWorker(
        backend_gateway=backend,
        pipeline=FakePipeline(),
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    assert worker.run_once() is True
    assert backend.failed[0][1] == {
        "workerId": "worker-1",
        "leaseToken": "lease-1",
        "code": "EXTRACTION_SOURCE_EMPTY",
        "category": "PERMANENT",
        "safeMessage": "Tệp minh chứng không có dữ liệu.",
        "retryable": False,
    }


def test_malformed_lease_message_is_rejected_without_processing(tmp_path: Path):
    worker = ExtractionWorker(
        backend_gateway=FakeBackend({"id": "job-1"}),
        pipeline=FakePipeline(),
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    with pytest.raises(ValueError, match="leaseToken"):
        worker.run_once()


@pytest.mark.parametrize(
    ("source", "expected_suffix"),
    [
        (b"%PDF-1.7", ".pdf"),
        (b"\x89PNG\r\n\x1a\n", ".png"),
        (b"\xff\xd8\xff\xe0", ".jpg"),
    ],
)
def test_worker_preserves_the_source_format_for_the_parser(
    tmp_path: Path, source: bytes, expected_suffix: str
):
    backend = FakeBackend({"id": "job-1", "leaseToken": "lease-1"}, source=source)
    pipeline = FakePipeline()
    worker = ExtractionWorker(
        backend_gateway=backend,
        pipeline=pipeline,
        temp_directory=tmp_path,
        worker_id="worker-1",
    )

    worker.run_once()

    assert pipeline.paths[0].suffix == expected_suffix


def test_worker_process_direct_invokes_pipeline(tmp_path: Path):
    test_file = tmp_path / "sample.png"
    test_file.write_bytes(b"\x89PNG\r\n\x1a\n")

    pipeline = FakePipeline()
    worker = ExtractionWorker(pipeline=pipeline)

    result = worker.process_direct(test_file, {"custom": "input"})
    assert result["finalStatus"] == "COMPLETED"
    assert len(pipeline.paths) == 1
    assert pipeline.paths[0] == test_file


def test_run_direct_extraction_missing_file_raises():
    from src.worker import run_direct_extraction

    with pytest.raises(FileNotFoundError):
        run_direct_extraction("non_existent_file_xyz.png")
