# Backend API Contract

Base URL is `BACKEND_URL` with `/api` appended when absent. Every request uses:

- `Content-Type: application/json`
- `X-Extraction-Worker-Key: EXTRACTION_WORKER_SECRET`

## Acquire

`POST /internal/extraction-worker/acquire`

```json
{"workerId":"python_worker_01"}
```

Returns a leased job or an empty response when no job is available. The response contains `id` and `leaseToken`.

RabbitMQ consumers claim the job named by a request message with `POST /internal/extraction-worker/{jobId}/acquire` and the same body. This prevents a request message from leasing an unrelated job.

## Heartbeat

`POST /internal/extraction-worker/{jobId}/heartbeat`

Send the worker ID and lease token periodically while parsing or OCR is in progress.

## Fetch source

`POST /internal/extraction-worker/{jobId}/source`

```json
{"workerId":"python_worker_01","leaseToken":"..."}
```

Returns the source PDF bytes. A lost lease must stop processing.

## Complete

`POST /internal/extraction-worker/{jobId}/complete`

Send worker ID, lease token, final status, classification result, candidates, fields, warnings, confidence, selected definition metadata, and `pipelineVersion`.

Use `NEEDS_REVIEW` for unknown/ambiguous classifications or failed confidence gates.

## Fail

`POST /internal/extraction-worker/{jobId}/fail`

Send `workerId`, `leaseToken`, `code`, `category`, `safeMessage`, and `retryable`. Retry only transient failures.

## RabbitMQ transport

- Exchange: `achievement.exchange` (durable, topic)
- Request queue `ai.extraction.request`, routing key `achievement.ai.extract.requested`
- Result queue `ai.extraction.result`, routing keys `achievement.ai.extract.completed` and `achievement.ai.extract.failed`
- Retry queue `ai.extraction.retry`, routing key `achievement.ai.extract.retry`
- Dead-letter queue `ai.extraction.dlq`, routing key `achievement.ai.extract.dead-letter`

Request messages contain `jobId`. Result messages contain `jobId`, `kind` (`COMPLETE` or `FAIL`), and the same validated payload used by the HTTP complete/fail endpoints.
