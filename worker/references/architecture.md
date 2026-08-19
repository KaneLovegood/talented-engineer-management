# Architecture

## Components

- `worker/src/worker.py`: lease orchestration, HTTP adapter, pipeline, heartbeat, and temporary-file lifecycle.
- `worker/src/rabbitmq_runner.py`: optional durable RabbitMQ request/result transport.
- `worker/src/parsers/pymupdf_parser.py`: PDF layout/text extraction.
- `worker/src/parsers/hybrid_document_parser.py`: page-level native/OCR selection and OCR confidence gating.
- `worker/src/parsers/paddleocr_parser.py`: lazy PP-OCRv6 adapter that preserves line scores and normalized boxes.
- `worker/src/evaluator/digital_quality.py`: source quality evaluation.
- `worker/src/classifiers/global_candidate_classifier.py`: document-definition classification.
- `worker/src/classifiers/achievement_type_classifier.py`: fallback classification against achievement types and aliases supplied with the job.
- `worker/src/extractors/primitives.py`: field-level extraction.
- `worker/src/extractors/generic_achievement.py`: reviewable candidate extraction from the supplied achievement-type schema.
- `worker/src/confidence/multi_factor.py`: confidence aggregation and critical gates.
- `worker/src/identity/identity_resolver.py`: identity matching support.
- Backend `ExtractionJobsService`: persistence, leases, retries, manifests, and result publication.

The worker loads `worker/.env` on startup. Shell environment variables still take precedence, so deployments can inject secrets without writing an environment file.

## Processing sequence

1. Consume a RabbitMQ request and claim its named job, or poll `acquire` when RabbitMQ is not configured.
2. Fetch the leased source PDF.
3. Write it to a temporary path.
4. Parse native layout and evaluate digital quality per page.
5. Run PaddleOCR once when needed, replace only weak pages, and flag low-confidence OCR pages for review.
6. Classify the merged document against the pinned document-definition catalog.
7. Extract configured fields for a matched definition. When no definition matches, classify against the supplied achievement types and extract their configured attributes.
8. Calculate confidence and critical gates.
9. Publish a terminal result through RabbitMQ, or complete through HTTP in polling mode.
10. Delete the temporary file regardless of outcome.

MongoDB job state, the execution manifest's pinned extraction input, and backend leases remain authoritative. Retries reuse the same definitions and achievement-type schemas. With `RABBITMQ_URL`, the worker consumes `ai.extraction.request` and publishes `ai.extraction.result`; without it, the worker uses HTTP polling. Both paths use the same pipeline and safe result payloads.

Definition-less extraction is provisional: fuzzy alias matching and low-confidence numeric fallback may populate a candidate, but its terminal status remains `NEEDS_REVIEW` until the student confirms or corrects it.

If RabbitMQ cannot be reached or its consumer exits, the runtime switches to HTTP polling so persisted jobs remain processable. Retry messages use a delayed retry queue and are released after the backend's maximum jittered backoff window.
