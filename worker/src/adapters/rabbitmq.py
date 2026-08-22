"""RabbitMQ request/result adapter for the standalone extraction worker."""

from __future__ import annotations

import json
import time
from typing import Any

import pika
from pika.adapters.blocking_connection import BlockingChannel

from src.adapters.http_gateway import RequestsBackendGateway

ACHIEVEMENT_EXCHANGE = "achievement.exchange"
EXTRACTION_REQUEST_QUEUE = "ai.extraction.request"
EXTRACTION_RESULT_QUEUE = "ai.extraction.result"
EXTRACTION_DEAD_LETTER_QUEUE = "ai.extraction.dlq"
EXTRACTION_RETRY_QUEUE = "ai.extraction.retry"
EXTRACTION_REQUEST_ROUTING_KEY = "achievement.ai.extract.requested"
EXTRACTION_COMPLETED_ROUTING_KEY = "achievement.ai.extract.completed"
EXTRACTION_FAILED_ROUTING_KEY = "achievement.ai.extract.failed"
EXTRACTION_DEAD_LETTER_ROUTING_KEY = "achievement.ai.extract.dead-letter"
EXTRACTION_RETRY_ROUTING_KEY = "achievement.ai.extract.retry"


def retry_delay_seconds(attempt_count: int) -> int:
    return min(30 * 2 ** max(0, attempt_count - 1), 900) + 11


class RabbitMqResultGateway:
    """Keeps lease/source traffic on HTTP and publishes terminal results through RabbitMQ."""

    def __init__(self, http: RequestsBackendGateway, channel: BlockingChannel):
        self.http = http
        self.channel = channel
        self.backend_url = http.backend_url

    def acquire_job(self, job_id: str | None = None) -> dict[str, Any] | None:
        return self.http.acquire_job(job_id)

    def fetch_source(self, job_id: str, lease_token: str) -> bytes:
        return self.http.fetch_source(job_id, lease_token)

    def heartbeat(self, job_id: str, lease_token: str) -> None:
        self.http.heartbeat(job_id, lease_token)

    def complete_job(self, job_id: str, payload: dict[str, Any]) -> None:
        self._publish(job_id, "COMPLETE", payload)

    def fail_job(self, job_id: str, payload: dict[str, Any]) -> None:
        self._publish(job_id, "FAIL", payload)

    def _publish(self, job_id: str, kind: str, payload: dict[str, Any]) -> None:
        self.channel.basic_publish(
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=(
                EXTRACTION_COMPLETED_ROUTING_KEY
                if kind == "COMPLETE"
                else EXTRACTION_FAILED_ROUTING_KEY
            ),
            body=json.dumps({"jobId": job_id, "kind": kind, "payload": payload}).encode("utf-8"),
            properties=pika.BasicProperties(
                content_type="application/json",
                delivery_mode=pika.DeliveryMode.Persistent,
                correlation_id=job_id,
            ),
            mandatory=True,
        )


class RabbitMqWorkerRunner:
    """Consumes extraction request messages and runs the extraction worker."""

    def __init__(
        self,
        rabbitmq_url: str,
        backend_url: str,
        worker_id: str = "python_worker_01",
        pipeline: Any | None = None,
    ):
        self.rabbitmq_url = rabbitmq_url
        self.backend_url = backend_url
        self.worker_id = worker_id
        self.pipeline = pipeline

    def run_forever(self) -> None:
        from src.runner import ExtractionWorker

        while True:
            try:
                parameters = pika.URLParameters(self.rabbitmq_url)
                connection = pika.BlockingConnection(parameters)
                channel = connection.channel()
                self._configure_topology(channel)
                http_gateway = RequestsBackendGateway(self.backend_url, self.worker_id)
                result_gateway = RabbitMqResultGateway(http_gateway, channel)
                worker = ExtractionWorker(
                    backend_url=self.backend_url,
                    worker_id=self.worker_id,
                    backend_gateway=result_gateway,
                    pipeline=self.pipeline,
                )

                def on_message(ch, method, properties, body):
                    try:
                        payload = json.loads(body.decode("utf-8")) if body else {}
                        job_id = payload.get("jobId") or payload.get("id")
                        if not isinstance(job_id, str) or not job_id:
                            ch.basic_ack(delivery_tag=method.delivery_tag)
                            return
                        job = worker.backend.acquire_job(job_id)
                        if not job:
                            ch.basic_ack(delivery_tag=method.delivery_tag)
                            return
                        worker.process_job(job)
                        ch.basic_ack(delivery_tag=method.delivery_tag)
                    except Exception as error:
                        print(f"[RabbitMQ] Processing error: {error}")
                        ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)

                channel.basic_qos(prefetch_count=1)
                channel.basic_consume(
                    queue=EXTRACTION_REQUEST_QUEUE,
                    on_message_callback=on_message,
                    auto_ack=False,
                )
                print(f"[RabbitMQ] Worker listening on {EXTRACTION_REQUEST_QUEUE}...")
                channel.start_consuming()
            except pika.exceptions.AMQPConnectionError as error:
                print(f"[RabbitMQ] Connection lost, retrying in 5s: {error}")
                time.sleep(5)
            except KeyboardInterrupt:
                print("[RabbitMQ] Worker stopped by user.")
                break

    @staticmethod
    def _configure_topology(channel: BlockingChannel) -> None:
        channel.exchange_declare(exchange=ACHIEVEMENT_EXCHANGE, exchange_type="topic", durable=True)
        channel.queue_declare(queue=EXTRACTION_REQUEST_QUEUE, durable=True)
        channel.queue_declare(queue=EXTRACTION_RESULT_QUEUE, durable=True)
        channel.queue_declare(queue=EXTRACTION_DEAD_LETTER_QUEUE, durable=True)
        channel.queue_declare(queue=EXTRACTION_RETRY_QUEUE, durable=True)

        channel.queue_bind(
            exchange=ACHIEVEMENT_EXCHANGE,
            queue=EXTRACTION_REQUEST_QUEUE,
            routing_key=EXTRACTION_REQUEST_ROUTING_KEY,
        )
        channel.queue_bind(
            exchange=ACHIEVEMENT_EXCHANGE,
            queue=EXTRACTION_RESULT_QUEUE,
            routing_key=EXTRACTION_COMPLETED_ROUTING_KEY,
        )
        channel.queue_bind(
            exchange=ACHIEVEMENT_EXCHANGE,
            queue=EXTRACTION_RESULT_QUEUE,
            routing_key=EXTRACTION_FAILED_ROUTING_KEY,
        )
        channel.queue_bind(
            exchange=ACHIEVEMENT_EXCHANGE,
            queue=EXTRACTION_DEAD_LETTER_QUEUE,
            routing_key=EXTRACTION_DEAD_LETTER_ROUTING_KEY,
        )
        channel.queue_bind(
            exchange=ACHIEVEMENT_EXCHANGE,
            queue=EXTRACTION_RETRY_QUEUE,
            routing_key=EXTRACTION_RETRY_ROUTING_KEY,
        )
