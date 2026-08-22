"""Document Parsers: Native PDF Vector Extraction, PaddleOCR Adapter, and Hybrid Merging."""

from src.parsers.hybrid import HybridDocumentParser, NativeLayoutParser, OcrLayoutParser
from src.parsers.native import PyMuPDFParser
from src.parsers.ocr import OcrPredictor, PaddleOcrParser
from src.parsers.vietocr import VietOcrPredictor

__all__ = [
    "PyMuPDFParser",
    "PaddleOcrParser",
    "VietOcrPredictor",
    "HybridDocumentParser",
    "NativeLayoutParser",
    "OcrLayoutParser",
    "OcrPredictor",
]
