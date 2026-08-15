"""
Pytest Golden Dataset Regression Test Suite.
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from src.classifiers.global_candidate_classifier import GlobalCandidateClassifier
from src.extractors.primitives import FieldPrimitivesExtractor
from src.worker import DEFAULT_IELTS_DEF

def test_ielts_classification():
    fixture_path = os.path.join(os.path.dirname(__file__), "fixtures", "sample_ielts.txt")
    with open(fixture_path, "r", encoding="utf-8") as f:
        text = f.read()

    res = GlobalCandidateClassifier.classify(text, [DEFAULT_IELTS_DEF])
    assert res["result"] == "MATCH"
    assert res["selectedDefinitionId"] == "IELTS"
    assert len(res["candidates"]) > 0
    assert res["candidates"][0]["score"] >= 0.85


def test_ielts_classification_accepts_the_standard_abbreviated_branding():
    text = """IELTS
Test Report Form
Test Results
Listening 8.0
Reading 6.5
Writing 6.0
Speaking 6.5
Overall Band Score 7.0
"""

    res = GlobalCandidateClassifier.classify(text, [DEFAULT_IELTS_DEF])

    assert res["result"] == "MATCH"
    assert res["selectedDefinitionId"] == "IELTS"

def test_ielts_field_extraction():
    fixture_path = os.path.join(os.path.dirname(__file__), "fixtures", "sample_ielts.txt")
    with open(fixture_path, "r", encoding="utf-8") as f:
        text = f.read()

    name_field = DEFAULT_IELTS_DEF["fields"][0] # candidate_name
    score_field = DEFAULT_IELTS_DEF["fields"][1] # overall_score

    name_res = FieldPrimitivesExtractor.extract_field(name_field, text, [])
    score_res = FieldPrimitivesExtractor.extract_field(score_field, text, [])

    assert name_res["extractedValue"] == "NGUYEN" or "NGUYEN" in str(name_res["extractedValue"])
    assert score_res["extractedValue"] == 7.5
    assert score_res["qualityScore"] >= 0.90


def test_enum_field_skips_interleaved_ocr_labels():
    level_field = {
        "key": "level",
        "type": "enum",
        "anchors": ["CEFR"],
        "validation": {"allowed_values": ["A1", "A2", "B1", "B2", "C1", "C2"]},
    }

    result = FieldPrimitivesExtractor.extract_field(
        level_field,
        "CEFR\nReading\nC1\nLevel",
        [],
    )

    assert result["extractedValue"] == "C1"

def test_unknown_document_classification():
    unknown_text = "RANDOM INVOICE #12345 TOTAL AMOUNT $500 PAID"
    res = GlobalCandidateClassifier.classify(unknown_text, [DEFAULT_IELTS_DEF])
    assert res["result"] == "UNKNOWN"
    assert res["selectedDefinitionId"] is None

if __name__ == "__main__":
    print("Running test_ielts_classification()...")
    test_ielts_classification()
    print("Running test_ielts_field_extraction()...")
    test_ielts_field_extraction()
    print("Running test_unknown_document_classification()...")
    test_unknown_document_classification()
    print("All Python Golden Dataset tests passed successfully!")

