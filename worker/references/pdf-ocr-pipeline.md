# PDF/OCR Pipeline

Dependencies are declared in `worker/requirements.txt`:

- PyMuPDF and pdfplumber for PDF parsing
- PaddleOCR, PaddlePaddle and OpenCV for OCR support
- requests for backend communication
- pydantic for typed validation where appropriate

Prefer native PDF text/layout extraction when available. Evaluate quality per page, then replace only insufficient pages with OCR output. A scanned page must not cause reliable native text on other pages to be discarded.

PaddleOCR is loaded lazily only when at least one native page is insufficient. The CPU defaults are:

- `OCR_MODEL_VARIANT=small`, selecting the explicit `PP-OCRv6_small_det` and `PP-OCRv6_small_rec` models;
- `OCR_DEVICE=cpu`;
- `OCR_MIN_LINE_CONFIDENCE=0.60`, excluding weaker recognized lines from extraction text;
- `OCR_REVIEW_PAGE_CONFIDENCE=0.75`, forcing review when the average score of an OCR page used by the pipeline is lower;
- `OCR_ENABLE_MKLDNN=false` on the current Windows/PaddlePaddle combination.

Set `OCR_MODEL_VARIANT=auto` to let PaddleOCR select a PP-OCRv6 model from `OCR_LANGUAGE` (default `vi`). Supported explicit variants are `tiny`, `small`, and `medium`. Set `PADDLE_PDX_CACHE_HOME` to use a persistent model cache; otherwise the worker uses an OS temporary cache directory.

Keep PaddleOCR recognition scores and real boxes in the page-layout result. Normalize boxes against the preprocessed image dimensions. If dimensions are unavailable, omit the box instead of fabricating a full-page location. Page confidence is calculated from all recognized non-empty lines, including lines excluded by the line-confidence threshold, so discarded noise cannot inflate the review score.

Classification must use published document definitions and distinguish `MATCH`, `UNKNOWN`, and `AMBIGUOUS`. Never force a match because one keyword is present.

Field extraction should honor each definition's field type, anchors, strategy, required flag, and validation bounds. Confidence must combine field quality and critical-gate results. Missing identity or required fields should lead to `NEEDS_REVIEW`.

Keep `pipelineVersion`, definition ID/version/hash, warnings, and confidence in completion payloads so results remain auditable.

The runtime does not send OCR text or evidence images to an external LLM. Any future LLM fallback requires an explicit provider, data-egress policy, cost budget, structured-output contract, and opt-in failure policy; it must receive only unresolved fields and may never replace deterministic validation or manual review.

## Next optimization gate

Build a versioned corpus of 100–300 anonymized documents spanning language certificates, university transcripts, conduct scores, research awards, and the other achievement types configured by the backend. Record per-field accuracy, classification accuracy, forced-review rate, p50/p95 latency, and OCR failure rate by document family.

Do not enable blanket deskewing, denoising, thresholding, or upscaling. Add preprocessing only as a retry for pages that fail measurable quality or confidence gates, and keep it only when the corpus shows a net gain without unacceptable latency. Use the same benchmark before changing the default OCR model variant or adding an LLM fallback.
