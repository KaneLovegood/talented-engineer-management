"""Standalone document-extraction worker entrypoint with backward-compatible exports."""

from __future__ import annotations

from pathlib import Path

from dotenv import load_dotenv

# Re-exports for backward compatibility
from src.adapters.http_gateway import (
    BackendGateway,
    EmptySourceError,
    LeaseHeartbeat,
    RequestsBackendGateway,
)
from src.domain.classifier import AchievementTypeClassifier, GlobalCandidateClassifier
from src.domain.extractor import FieldPrimitivesExtractor, GenericAchievementExtractor
from src.domain.models import ParsedDocument
from src.domain.quality import DigitalQualityEvaluator, MultiFactorQualityCalculator
from src.parsers.hybrid import HybridDocumentParser
from src.parsers.native import PyMuPDFParser
from src.parsers.ocr import PaddleOcrParser
from src.pipeline.extraction import CatalogExtractionPipeline
from src.runner import ExtractionWorker, main, run_direct_extraction

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

__all__ = [
    "BackendGateway",
    "RequestsBackendGateway",
    "LeaseHeartbeat",
    "EmptySourceError",
    "CatalogExtractionPipeline",
    "ExtractionWorker",
    "run_direct_extraction",
    "HybridDocumentParser",
    "PyMuPDFParser",
    "PaddleOcrParser",
    "ParsedDocument",
    "GlobalCandidateClassifier",
    "AchievementTypeClassifier",
    "FieldPrimitivesExtractor",
    "GenericAchievementExtractor",
    "DigitalQualityEvaluator",
    "MultiFactorQualityCalculator",
]

if __name__ == "__main__":
    main()
