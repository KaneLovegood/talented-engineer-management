"""Core Domain Package: Entities, Classification, Extraction, Quality Gating, and Text Normalization."""

from src.domain.classifier import AchievementTypeClassifier, GlobalCandidateClassifier
from src.domain.extractor import FieldPrimitivesExtractor, GenericAchievementExtractor
from src.domain.models import ExtractedField, FieldProvenance, ParsedDocument
from src.domain.quality import DigitalQualityEvaluator, MultiFactorQualityCalculator
from src.domain.text import normalize_text, normalize_vietnamese_text, phrase_similarity

__all__ = [
    "ParsedDocument",
    "FieldProvenance",
    "ExtractedField",
    "AchievementTypeClassifier",
    "GlobalCandidateClassifier",
    "FieldPrimitivesExtractor",
    "GenericAchievementExtractor",
    "DigitalQualityEvaluator",
    "MultiFactorQualityCalculator",
    "normalize_vietnamese_text",
    "normalize_text",
    "phrase_similarity",
]
