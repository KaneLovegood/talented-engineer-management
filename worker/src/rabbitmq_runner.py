"""RabbitMQ request/result adapter for the standalone extraction worker."""

from __future__ import annotations

import json
import time
from typing import Any, Dict, Optional

import pika
from pika.adapters.blocking_connection import BlockingChannel

from src.worker import BackendGateway, ExtractionWorker, RequestsBackendGateway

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
    # The backend adds up to ten seconds of jitter to the same exponential schedule.
    return min(30 * 2 ** max(0, attempt_count - 1), 900) + 11


class RabbitMqResultGateway:
    """Keeps lease/source traffic on HTTP and publishes terminal results through RabbitMQ."""

    def __init__(self, http: RequestsBackendGateway, channel: BlockingChannel):
        self.http = http
        self.channel = channel
        self.backend_url = http.backend_url

    def acquire_job(self, job_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
        return self.http.acquire_job(job_id)

    def fetch_source(self, job_id: str, lease_token: str) -> bytes:
        return self.http.fetch_source(job_id, lease_token)

    def heartbeat(self, job_id: str, lease_token: str) -> None:
        self.http.heartbeat(job_id, lease_token)

    def complete_job(self, job_id: str, payload: Dict[str, Any]) -> None:
        self._publish(job_id, "COMPLETE", payload)

    def fail_job(self, job_id: str, payload: Dict[str, Any]) -> None:
        self._publish(job_id, "FAIL", payload)

    def _publish(self, job_id: str, kind: str, payload: Dict[str, Any]) -> None:
        self.channel.basic_publish(
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=(
                EXTRACTION_COMPLETED_ROUTING_KEY
                if kind == "COMPLETE"
                else EXTRACTION_FAILED_ROUTING_KEY
            ),
            body=json.dumps(
                {"jobId": job_id, "kind": kind, "payload": payload},
                ensure_ascii=False,
            ).encode("utf-8"),
            properties=pika.BasicProperties(
                content_type="application/json",
                delivery_mode=2,
                correlation_id=job_id,
                message_id=f"{job_id}:{kind}:{int(time.time() * 1000)}",
                timestamp=int(time.time()),
                type="achievement.extraction.result",
            ),
            mandatory=True,
        )


class RabbitMqWorkerRunner:
    def __init__(self, rabbitmq_url: str, backend_url: str, worker_id: str):
        self.rabbitmq_url = rabbitmq_url
        self.backend_url = backend_url
        self.worker_id = worker_id

    def run_forever(self) -> None:
        parameters = pika.URLParameters(self.rabbitmq_url)
        parameters.heartbeat = max(parameters.heartbeat or 0, 600)
        connection = pika.BlockingConnection(parameters)
        channel = connection.channel()
        self._configure_topology(channel)
        channel.confirm_delivery()
        channel.basic_qos(prefetch_count=1)

        http = RequestsBackendGateway(self.backend_url, self.worker_id)
        gateway: BackendGateway = RabbitMqResultGateway(http, channel)
        worker = ExtractionWorker(worker_id=self.worker_id, backend_gateway=gateway)

        def process_message(
            current_channel: BlockingChannel,
            method: pika.spec.Basic.Deliver,
            _properties: pika.BasicProperties,
            body: bytes,
        ) -> None:
            try:
                message = json.loads(body.decode("utf-8"))
                job_id = message.get("jobId") if isinstance(message, dict) else None
                if not isinstance(job_id, str) or not job_id:
                    current_channel.basic_reject(method.delivery_tag, requeue=False)
                    return
                job = gateway.acquire_job(job_id)
                if not job:
                    # A duplicate request can arrive after another worker has leased or finished it.
                    current_channel.basic_ack(method.delivery_tag)
                    return
                completed = worker.process_job(job)
                if not completed:
                    self._schedule_retry(
                        current_channel,
                        job_id,
                        int(job.get("attemptCount") or 1),
                    )
                current_channel.basic_ack(method.delivery_tag)
            except Exception as error:
                print(f"[Worker] RabbitMQ request failed: {error}")
                if current_channel.is_open:
                    current_channel.basic_nack(method.delivery_tag, requeue=True)

        channel.basic_consume(
            queue=EXTRACTION_REQUEST_QUEUE,
            on_message_callback=process_message,
            auto_ack=False,
        )
        print(f"Worker initialized. Consuming {EXTRACTION_REQUEST_QUEUE} through RabbitMQ.")
        try:
            channel.start_consuming()
        finally:
            if channel.is_open:
                channel.close()
            if connection.is_open:
                connection.close()

    def _configure_topology(self, channel: BlockingChannel) -> None:
        channel.exchange_declare(
            exchange=ACHIEVEMENT_EXCHANGE,
            exchange_type="topic",
            durable=True,
        )
        channel.queue_declare(queue=EXTRACTION_DEAD_LETTER_QUEUE, durable=True)
        channel.queue_bind(
            queue=EXTRACTION_DEAD_LETTER_QUEUE,
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=EXTRACTION_DEAD_LETTER_ROUTING_KEY,
        )
        arguments = {
            "x-dead-letter-exchange": ACHIEVEMENT_EXCHANGE,
            "x-dead-letter-routing-key": EXTRACTION_DEAD_LETTER_ROUTING_KEY,
        }
        channel.queue_declare(
            queue=EXTRACTION_REQUEST_QUEUE,
            durable=True,
            arguments=arguments,
        )
        channel.queue_declare(
            queue=EXTRACTION_RESULT_QUEUE,
            durable=True,
            arguments=arguments,
        )
        channel.queue_declare(
            queue=EXTRACTION_RETRY_QUEUE,
            durable=True,
            arguments={
                "x-dead-letter-exchange": ACHIEVEMENT_EXCHANGE,
                "x-dead-letter-routing-key": EXTRACTION_REQUEST_ROUTING_KEY,
            },
        )
        channel.queue_bind(
            queue=EXTRACTION_REQUEST_QUEUE,
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=EXTRACTION_REQUEST_ROUTING_KEY,
        )
        channel.queue_bind(
            queue=EXTRACTION_RESULT_QUEUE,
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=EXTRACTION_COMPLETED_ROUTING_KEY,
        )
        channel.queue_bind(
            queue=EXTRACTION_RESULT_QUEUE,
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=EXTRACTION_FAILED_ROUTING_KEY,
        )
        channel.queue_bind(
            queue=EXTRACTION_RETRY_QUEUE,
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=EXTRACTION_RETRY_ROUTING_KEY,
        )

    def _schedule_retry(
        self,
        channel: BlockingChannel,
        job_id: str,
        attempt_count: int,
    ) -> None:
        delay_seconds = retry_delay_seconds(attempt_count)
        channel.basic_publish(
            exchange=ACHIEVEMENT_EXCHANGE,
            routing_key=EXTRACTION_RETRY_ROUTING_KEY,
            body=json.dumps(
                {
                    "jobId": job_id,
                    "requestedAt": int(time.time()),
                    "retryAttempt": attempt_count,
                    "version": 1,
                }
            ).encode("utf-8"),
            properties=pika.BasicProperties(
                content_type="application/json",
                correlation_id=job_id,
                delivery_mode=2,
                expiration=str(delay_seconds * 1000),
                message_id=f"{job_id}:retry:{attempt_count}",
                timestamp=int(time.time()),
                type="achievement.extraction.retry",
            ),
            mandatory=True,
        )
