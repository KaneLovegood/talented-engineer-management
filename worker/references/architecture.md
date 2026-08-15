# Architecture

## Components

- `worker/src/worker.py`: lease orchestration, HTTP adapter, pipeline, heartbeat, and temporary-file lifecycle.
- `worker/src/rabbitmq_runner.py`: optional durable RabbitMQ request/result transport.
- `worker/src/parsers/pymupdf_parser.py`: PDF layout/text extraction.
- `worker/src/evaluator/digital_quality.py`: source quality evaluation.
- `worker/src/classifiers/global_candidate_classifier.py`: document-definition classification.
- `worker/src/extractors/primitives.py`: field-level extraction.
- `worker/src/confidence/multi_factor.py`: confidence aggregation and critical gates.
- `worker/src/identity/identity_resolver.py`: identity matching support.
- Backend `ExtractionJobsService`: persistence, leases, retries, manifests, and result publication.

The worker loads `worker/.env` on startup. Shell environment variables still take precedence, so deployments can inject secrets without writing an environment file.

## Processing sequence

1. Consume a RabbitMQ request and claim its named job, or poll `acquire` when RabbitMQ is not configured.
2. Fetch the leased source PDF.
3. Write it to a temporary path.
4. Parse layout and full text.
5. Evaluate digital quality, fall back to PaddleOCR when needed, and classify against the active catalog.
6. Extract configured fields for a matched definition.
7. Calculate confidence and critical gates.
8. Publish a terminal result through RabbitMQ, or complete through HTTP in polling mode.
9. Delete the temporary file regardless of outcome.

MongoDB job state and backend leases remain authoritative. With `RABBITMQ_URL`, the worker consumes `ai.extraction.request` and publishes `ai.extraction.result`; without it, the worker uses HTTP polling. Both paths use the same pipeline and safe result payloads.

If RabbitMQ cannot be reached or its consumer exits, the runtime switches to HTTP polling so persisted jobs remain processable. Retry messages use a delayed retry queue and are released after the backend's maximum jittered backoff window.
