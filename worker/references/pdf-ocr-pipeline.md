# PDF/OCR Pipeline

Dependencies are declared in `worker/requirements.txt`:

- PyMuPDF and pdfplumber for PDF parsing
- PaddleOCR, PaddlePaddle and OpenCV for OCR support
- requests for backend communication
- pydantic for typed validation where appropriate

Prefer native PDF text/layout extraction when available. Use OCR for image-based or insufficient-quality pages. Preserve page and field provenance when extending the result model.

PaddleOCR is loaded lazily only when the native text layer is insufficient. Set `OCR_LANGUAGE` to override the default English model and `PADDLE_PDX_CACHE_HOME` to choose a persistent model cache; otherwise the worker uses an OS temporary cache directory.

Classification must use published document definitions and distinguish `MATCH`, `UNKNOWN`, and `AMBIGUOUS`. Never force a match because one keyword is present.

Field extraction should honor each definition's field type, anchors, strategy, required flag, and validation bounds. Confidence must combine field quality and critical-gate results. Missing identity or required fields should lead to `NEEDS_REVIEW`.

Keep `pipelineVersion`, definition ID/version/hash, warnings, and confidence in completion payloads so results remain auditable.
