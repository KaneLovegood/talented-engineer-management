"""HTTP adapter and lease heartbeat for the backend's extraction worker interface."""

from __future__ import annotations

import os
import threading
from typing import Any, Protocol

import requests


class BackendGateway(Protocol):
    def acquire_job(self, job_id: str | None = None) -> dict[str, Any] | None: ...

    def fetch_source(self, job_id: str, lease_token: str) -> bytes: ...

    def heartbeat(self, job_id: str, lease_token: str) -> None: ...

    def complete_job(self, job_id: str, payload: dict[str, Any]) -> None: ...

    def fail_job(self, job_id: str, payload: dict[str, Any]) -> None: ...


class RequestsBackendGateway:
    """HTTP adapter for the backend's lease-based worker interface."""

    def __init__(self, backend_url: str, worker_id: str):
        normalized = backend_url.rstrip("/")
        self.backend_url = normalized if normalized.endswith("/api") else f"{normalized}/api"
        self.worker_id = worker_id
        self.headers = {
            "Content-Type": "application/json",
            "X-Extraction-Worker-Key": os.getenv("EXTRACTION_WORKER_SECRET", "dev-worker-secret"),
        }

    def acquire_job(self, job_id: str | None = None) -> dict[str, Any] | None:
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

    def complete_job(self, job_id: str, payload: dict[str, Any]) -> None:
        response = requests.post(
            f"{self.backend_url}/internal/extraction-worker/{job_id}/complete",
            json=payload,
            headers=self.headers,
            timeout=30,
        )
        response.raise_for_status()

    def fail_job(self, job_id: str, payload: dict[str, Any]) -> None:
        response = requests.post(
            f"{self.backend_url}/internal/extraction-worker/{job_id}/fail",
            json=payload,
            headers=self.headers,
            timeout=10,
        )
        response.raise_for_status()


class LeaseHeartbeat:
    """Threaded heartbeat emitter for leased extraction jobs."""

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
        self._thread: threading.Thread | None = None
        self.error: Exception | None = None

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
            except Exception as error:
                self.error = error
                print(f"[Worker] Heartbeat failed for {self.job_id}: {error}")
                return


class EmptySourceError(RuntimeError):
    pass
