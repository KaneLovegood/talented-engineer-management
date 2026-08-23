---
name: talent-pdf-worker
description: Maintain and extend the standalone Python PDF extraction worker used by the Talented Engineer Management System. Use for OCR/PDF parsing, document classification, field extraction, confidence gates, RabbitMQ or polling transport, lease heartbeats, backend job completion/failure, and extraction tests.
---

# Talent PDF Worker

Use this skill when changing the runtime worker in `worker/` or designing compatible extraction behavior.

## Runtime model

- The worker is a standalone Python daemon, not FastAPI, Flask, Celery, or BullMQ.
- With `RABBITMQ_URL`, `worker/src/rabbitmq_runner.py` consumes durable request messages and publishes durable result messages; without it, `worker/src/worker.py` polls the NestJS backend over HTTP.
- Both transports acquire a backend lease, download the source PDF, process it locally, and preserve the same completion/failure contract.
- Preserve worker ID, lease token, heartbeat/lease semantics, retry behavior, and idempotent job lifecycle.

## Required workflow

1. Read [architecture.md](references/architecture.md) for component boundaries and processing sequence.
2. Read [backend-api.md](references/backend-api.md) before changing request payloads or lifecycle calls.
3. Read [pdf-ocr-pipeline.md](references/pdf-ocr-pipeline.md) before changing parsing, classification, extraction, or confidence logic.
4. Read [testing.md](references/testing.md) before adding or updating tests.
5. Keep backend-facing payloads compatible and fail safely with a typed error code and safe message.
6. Add tests for successful extraction, unknown/ambiguous documents, missing files, and low-confidence results.

## Invariants

- Never acknowledge a job without a valid worker ID and lease token.
- Do not expose raw exceptions in `safeMessage`.
- Unknown or ambiguous classifications must complete as `NEEDS_REVIEW`, not as a false positive.
- Low confidence or failed critical gates must complete as `NEEDS_REVIEW`.
- Always remove temporary source files in a `finally` block.
- Keep pipeline versions explicit in completion payloads.
- Do not silently change definition IDs, field keys, validation ranges, or API routes.

## Scope boundary

The skill package documents and guides the runtime worker. The executable implementation remains in `worker/`; do not move it into this skill directory unless explicitly requested.
