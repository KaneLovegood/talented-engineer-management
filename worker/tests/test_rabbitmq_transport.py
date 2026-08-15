import json
from typing import Any, Dict, Optional

from src.rabbitmq_runner import (
    ACHIEVEMENT_EXCHANGE,
    EXTRACTION_COMPLETED_ROUTING_KEY,
    EXTRACTION_FAILED_ROUTING_KEY,
    EXTRACTION_RESULT_QUEUE,
    RabbitMqResultGateway,
    RabbitMqWorkerRunner,
    retry_delay_seconds,
)


class FakeHttp:
    backend_url = "http://localhost:3000/api"

    def acquire_job(self, job_id: Optional[str] = None):
        return {"id": job_id, "leaseToken": "lease-1"}

    def fetch_source(self, job_id: str, lease_token: str) -> bytes:
        return b"pdf"

    def heartbeat(self, job_id: str, lease_token: str) -> None:
        return None


class FakeChannel:
    def __init__(self):
        self.published: list[Dict[str, Any]] = []

    def basic_publish(self, **kwargs):
        self.published.append(kwargs)
        return True


def test_rabbit_result_gateway_publishes_a_durable_correlated_result():
    channel = FakeChannel()
    gateway = RabbitMqResultGateway(FakeHttp(), channel)  # type: ignore[arg-type]

    gateway.complete_job("job-1", {"finalStatus": "COMPLETED"})

    published = channel.published[0]
    assert published["exchange"] == ACHIEVEMENT_EXCHANGE
    assert published["routing_key"] == EXTRACTION_COMPLETED_ROUTING_KEY
    assert published["mandatory"] is True
    assert published["properties"].delivery_mode == 2
    assert published["properties"].correlation_id == "job-1"
    assert json.loads(published["body"].decode("utf-8")) == {
        "jobId": "job-1",
        "kind": "COMPLETE",
        "payload": {"finalStatus": "COMPLETED"},
    }


def test_rabbit_gateway_claims_the_job_named_by_the_request_message():
    gateway = RabbitMqResultGateway(FakeHttp(), FakeChannel())  # type: ignore[arg-type]

    assert gateway.acquire_job("job-1") == {"id": "job-1", "leaseToken": "lease-1"}


def test_retry_delay_matches_the_backend_exponential_backoff():
    assert retry_delay_seconds(1) == 41
    assert retry_delay_seconds(2) == 71
    assert retry_delay_seconds(6) == 911


class FakeTopologyChannel:
    def __init__(self):
        self.exchange: tuple[str, str, bool] | None = None
        self.bindings: list[tuple[str, str]] = []

    def exchange_declare(self, *, exchange: str, exchange_type: str, durable: bool):
        self.exchange = (exchange, exchange_type, durable)

    def queue_declare(self, **_kwargs):
        return None

    def queue_bind(self, *, queue: str, exchange: str, routing_key: str):
        assert exchange == ACHIEVEMENT_EXCHANGE
        self.bindings.append((queue, routing_key))


def test_topology_routes_only_terminal_results_to_the_result_queue():
    channel = FakeTopologyChannel()
    runner = RabbitMqWorkerRunner("amqp://localhost", "http://localhost:3000", "worker-1")

    runner._configure_topology(channel)  # type: ignore[arg-type]

    assert channel.exchange == (ACHIEVEMENT_EXCHANGE, "topic", True)
    result_bindings = {binding for binding in channel.bindings if binding[0] == EXTRACTION_RESULT_QUEUE}
    assert result_bindings == {
        (EXTRACTION_RESULT_QUEUE, EXTRACTION_COMPLETED_ROUTING_KEY),
        (EXTRACTION_RESULT_QUEUE, EXTRACTION_FAILED_ROUTING_KEY),
    }
