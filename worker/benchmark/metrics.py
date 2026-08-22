"""Benchmark metrics for OCR evaluation: CER, WER, and Accuracy."""

from __future__ import annotations

import unicodedata
from typing import Dict, List, Sequence, Tuple


def _normalize_text(text: str) -> str:
    """Normalize text for consistent evaluation (NFC unicode, whitespace trimmed)."""
    if not text:
        return ""
    normalized = unicodedata.normalize("NFC", text.strip())
    # Collapse multiple spaces into single space
    return " ".join(normalized.split())


def levenshtein_distance(s1: Sequence[str] | str, s2: Sequence[str] | str) -> int:
    """Compute Levenshtein edit distance between two sequences (characters or words)."""
    m, n = len(s1), len(s2)
    if m == 0:
        return n
    if n == 0:
        return m

    # Use single row DP for memory efficiency
    previous_row = list(range(n + 1))
    current_row = [0] * (n + 1)

    for i in range(1, m + 1):
        current_row[0] = i
        for j in range(1, n + 1):
            cost = 0 if s1[i - 1] == s2[j - 1] else 1
            current_row[j] = min(
                previous_row[j] + 1,        # deletion
                current_row[j - 1] + 1,     # insertion
                previous_row[j - 1] + cost  # substitution
            )
        previous_row[:] = current_row[:]

    return current_row[n]


def calculate_cer(reference: str, hypothesis: str, normalize: bool = True) -> float:
    """
    Calculate Character Error Rate (CER).
    CER = Levenshtein_distance(ref_chars, hyp_chars) / len(ref_chars)
    """
    ref = _normalize_text(reference) if normalize else reference
    hyp = _normalize_text(hypothesis) if normalize else hypothesis

    if not ref:
        return 0.0 if not hyp else 1.0

    dist = levenshtein_distance(ref, hyp)
    return round(dist / len(ref), 4)


def calculate_wer(reference: str, hypothesis: str, normalize: bool = True) -> float:
    """
    Calculate Word Error Rate (WER).
    WER = Levenshtein_distance(ref_words, hyp_words) / len(ref_words)
    """
    ref = _normalize_text(reference) if normalize else reference
    hyp = _normalize_text(hypothesis) if normalize else hypothesis

    ref_words = ref.split()
    hyp_words = hyp.split()

    if not ref_words:
        return 0.0 if not hyp_words else 1.0

    dist = levenshtein_distance(ref_words, hyp_words)
    return round(dist / len(ref_words), 4)


def evaluate_batch(
    samples: List[Tuple[str, str, float]]  # (reference, hypothesis, latency_ms)
) -> Dict[str, float]:
    """Evaluate batch of OCR predictions against ground truth references."""
    if not samples:
        return {
            "total_samples": 0,
            "average_cer": 0.0,
            "average_wer": 0.0,
            "char_accuracy": 1.0,
            "word_accuracy": 1.0,
            "average_latency_ms": 0.0,
        }

    total_cer = 0.0
    total_wer = 0.0
    total_latency = 0.0

    for ref, hyp, latency in samples:
        cer = calculate_cer(ref, hyp)
        wer = calculate_wer(ref, hyp)
        total_cer += cer
        total_wer += wer
        total_latency += latency

    n = len(samples)
    avg_cer = total_cer / n
    avg_wer = total_wer / n

    return {
        "total_samples": n,
        "average_cer": round(avg_cer, 4),
        "average_wer": round(avg_wer, 4),
        "char_accuracy": round(max(0.0, 1.0 - avg_cer), 4),
        "word_accuracy": round(max(0.0, 1.0 - avg_wer), 4),
        "average_latency_ms": round(total_latency / n, 2),
    }
