"""Classify OCR text against achievement types supplied by the backend."""

from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional, Tuple


def normalize_text(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value.replace("đ", "d").replace("Đ", "D"))
    without_marks = "".join(
        character for character in decomposed if not unicodedata.combining(character)
    )
    return " ".join(re.findall(r"[a-z0-9]+", without_marks.casefold()))


def phrase_similarity(normalized_phrase: str, normalized_text: str) -> float:
    """Compare a configured phrase with similarly sized OCR token windows."""
    phrase_tokens = normalized_phrase.split()
    text_tokens = normalized_text.split()
    if not phrase_tokens or not text_tokens:
        return 0.0
    if normalized_phrase in normalized_text:
        return 1.0

    best = 0.0
    target_size = len(phrase_tokens)
    for window_size in range(max(1, target_size - 1), target_size + 2):
        for start in range(max(0, len(text_tokens) - window_size + 1)):
            window = " ".join(text_tokens[start : start + window_size])
            best = max(best, SequenceMatcher(None, normalized_phrase, window).ratio())
    return best


class AchievementTypeClassifier:
    """Rank the business taxonomy from the job input without owning that taxonomy."""

    MATCH_THRESHOLD = 0.5
    MATCH_MARGIN = 0.15

    @classmethod
    def classify(
        cls,
        document_text: str,
        achievement_types: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        normalized_document = normalize_text(document_text)
        document_tokens = set(normalized_document.split())
        ranked: List[Tuple[Dict[str, Any], float]] = []

        for achievement_type in achievement_types:
            score = cls._score_type(
                achievement_type,
                normalized_document,
                document_tokens,
            )
            if score > 0:
                ranked.append((achievement_type, score))

        ranked.sort(key=lambda item: item[1], reverse=True)
        candidates = [
            {
                "definitionId": f"ACHIEVEMENT_TYPE:{item.get('code', '')}",
                "achievementTypeId": item.get("id"),
                "score": round(score, 2),
            }
            for item, score in ranked
        ]
        if not ranked or ranked[0][1] < cls.MATCH_THRESHOLD:
            return {
                "result": "UNKNOWN",
                "candidates": candidates,
                "selectedAchievementTypeId": None,
            }

        top_type, top_score = ranked[0]
        second_score = ranked[1][1] if len(ranked) > 1 else 0.0
        if second_score >= cls.MATCH_THRESHOLD and top_score - second_score < cls.MATCH_MARGIN:
            return {
                "result": "AMBIGUOUS",
                "candidates": candidates,
                "selectedAchievementTypeId": None,
            }

        return {
            "result": "MATCH",
            "candidates": candidates,
            "selectedAchievementTypeId": top_type.get("id"),
        }

    @staticmethod
    def selected_type(
        classification: Dict[str, Any],
        achievement_types: List[Dict[str, Any]],
    ) -> Optional[Dict[str, Any]]:
        selected_id = classification.get("selectedAchievementTypeId")
        return next(
            (item for item in achievement_types if item.get("id") == selected_id),
            None,
        )

    @classmethod
    def _score_type(
        cls,
        achievement_type: Dict[str, Any],
        normalized_document: str,
        document_tokens: set[str],
    ) -> float:
        code_phrase = normalize_text(str(achievement_type.get("code") or "").replace("_", " "))
        name_phrase = normalize_text(str(achievement_type.get("name") or ""))
        description = normalize_text(str(achievement_type.get("description") or ""))
        score = 0.0

        if name_phrase and name_phrase in normalized_document:
            score = max(score, 0.8)
        elif phrase_similarity(name_phrase, normalized_document) >= 0.82:
            score = max(score, 0.7)
        if code_phrase and code_phrase in normalized_document:
            score = max(score, 0.7)

        for alias in achievement_type.get("classificationAliases") or []:
            alias_phrase = normalize_text(str(alias))
            if alias_phrase and alias_phrase in normalized_document:
                alias_score = 0.75 if len(alias_phrase.split()) > 1 else 0.45
                score = max(score, alias_score)
            elif phrase_similarity(alias_phrase, normalized_document) >= 0.82:
                score = max(score, 0.65)

        name_tokens = set(name_phrase.split())
        if name_tokens:
            score = max(score, 0.7 * len(name_tokens & document_tokens) / len(name_tokens))

        description_tokens = set(description.split())
        if description_tokens:
            score = max(
                score,
                0.45
                * len(description_tokens & document_tokens)
                / min(len(description_tokens), 8),
            )

        matching_labels = 0
        for field in achievement_type.get("attributesSchema") or []:
            label = normalize_text(str(field.get("label") or ""))
            if label and label in normalized_document:
                matching_labels += 1
        score += min(0.2, matching_labels * 0.1)
        return min(1.0, score)
