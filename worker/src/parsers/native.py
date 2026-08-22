"""PyMuPDF native vector text and table structure parser.

Normalizes all bounding boxes to relative [0..1] range: [ymin, xmin, ymax, xmax].
"""

from __future__ import annotations

import os
from typing import Any


class PyMuPDFParser:
    @staticmethod
    def extract_layout(file_path: str) -> list[dict[str, Any]]:
        """
        Extracts pages text, blocks, and words with normalized coordinates [0..1].
        If PyMuPDF is not installed or file is plain text, falls back to mock structure.
        """
        pages_layout: list[dict[str, Any]] = []

        try:
            import pymupdf as fitz  # PyMuPDF

            doc = fitz.open(file_path)
            for page_idx, page in enumerate(doc):
                width = page.rect.width
                height = page.rect.height
                text = page.get_text()
                words = []

                # word tuple: (x0, y0, x1, y1, word, block_no, line_no, word_no)
                for w in page.get_text("words"):
                    xmin = max(0.0, min(1.0, w[0] / width))
                    ymin = max(0.0, min(1.0, w[1] / height))
                    xmax = max(0.0, min(1.0, w[2] / width))
                    ymax = max(0.0, min(1.0, w[3] / height))
                    words.append(
                        {
                            "text": w[4],
                            "bbox": {
                                "page": page_idx + 1,
                                "ymin": ymin,
                                "xmin": xmin,
                                "ymax": ymax,
                                "xmax": xmax,
                            },
                        }
                    )

                pages_layout.append(
                    {
                        "page": page_idx + 1,
                        "text": text,
                        "width": width,
                        "height": height,
                        "words": words,
                    }
                )
            doc.close()
            return pages_layout
        except Exception:
            # Plain text or fallback mode for text files
            if os.path.isfile(file_path):
                with open(file_path, encoding="utf-8", errors="ignore") as f:
                    content = f.read()
            else:
                content = ""

            return [
                {
                    "page": 1,
                    "text": content,
                    "width": 600,
                    "height": 800,
                    "words": [
                        {
                            "text": word,
                            "bbox": {
                                "page": 1,
                                "ymin": 0.1,
                                "xmin": 0.1,
                                "ymax": 0.2,
                                "xmax": 0.9,
                            },
                        }
                        for word in content.split()
                    ],
                }
            ]
