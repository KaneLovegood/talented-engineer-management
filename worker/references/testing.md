# Testing

Run tests from the repository root with the worker environment installed:

```bash
python -m pytest worker/tests
```

Add deterministic unit tests for parser output, classification thresholds, field validation, confidence gates, and backend payload construction. Use fixture PDFs or text fixtures instead of live backend calls.

At minimum verify:

- a valid document reaches `COMPLETED` when critical gates pass;
- an unknown or ambiguous document reaches `NEEDS_REVIEW`;
- missing source bytes produce a permanent failure;
- transient backend failures are marked retryable;
- temporary files are removed after success and failure;
- the worker uses the configured backend URL, worker ID, secret, and polling interval;
- RabbitMQ result messages are persistent, mandatory, and correlated to the extraction job;
- RabbitMQ request messages claim the named job instead of an arbitrary queued job.
