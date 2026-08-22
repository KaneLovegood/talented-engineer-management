"""Unit tests for OCR benchmark metrics."""

import pytest
from benchmark.metrics import calculate_cer, calculate_wer, evaluate_batch, levenshtein_distance


def test_levenshtein_distance_exact_and_variations():
    assert levenshtein_distance("hello", "hello") == 0
    assert levenshtein_distance("kitten", "sitting") == 3
    assert levenshtein_distance("", "test") == 4
    assert levenshtein_distance("test", "") == 4


def test_cer_calculation():
    # Exact match -> CER = 0
    assert calculate_cer("BẰNG KHEN", "BẰNG KHEN") == 0.0

    # 1 char difference out of 9
    cer = calculate_cer("BẰNG KHEN", "BĂNG KHEN")
    assert 0.10 <= cer <= 0.12

    # Empty cases
    assert calculate_cer("", "") == 0.0
    assert calculate_cer("abc", "") == 1.0


def test_wer_calculation():
    # Exact match -> WER = 0
    assert calculate_wer("TRƯỜNG ĐẠI HỌC BÁCH KHOA", "TRƯỜNG ĐẠI HỌC BÁCH KHOA") == 0.0

    # 1 word substituted out of 5 words
    wer = calculate_wer("TRƯỜNG ĐẠI HỌC BÁCH KHOA", "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ")
    assert wer == 0.4  # 2 words replaced out of 5 words = 0.4

    assert calculate_wer("", "") == 0.0


def test_evaluate_batch():
    samples = [
        ("Nguyen Van A", "Nguyen Van A", 50.0),
        ("Candidate Name", "Candidate Name", 40.0),
        ("Score 8.0", "Score 8.O", 60.0),
    ]

    report = evaluate_batch(samples)
    assert report["total_samples"] == 3
    assert report["char_accuracy"] > 0.95
    assert report["average_latency_ms"] == 50.0
