"""Domain document classification against catalog definitions and business taxonomy."""

from __future__ import annotations

from typing import Any

from src.domain.text import normalize_text, phrase_similarity


class AchievementTypeClassifier:
    """Rank the business taxonomy from the job input without owning that taxonomy."""

    MATCH_THRESHOLD = 0.5
    MATCH_MARGIN = 0.15

    @classmethod
    def classify(
        cls,
        document_text: str,
        achievement_types: list[dict[str, Any]],
    ) -> dict[str, Any]:
        normalized_document = normalize_text(document_text)
        document_tokens = set(normalized_document.split())
        ranked: list[tuple[dict[str, Any], float]] = []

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
        classification: dict[str, Any],
        achievement_types: list[dict[str, Any]],
    ) -> dict[str, Any] | None:
        selected_id = classification.get("selectedAchievementTypeId")
        return next(
            (item for item in achievement_types if item.get("id") == selected_id),
            None,
        )

    @classmethod
    def _score_type(
        cls,
        achievement_type: dict[str, Any],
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
                0.45 * len(description_tokens & document_tokens) / min(len(description_tokens), 8),
            )

        matching_labels = 0
        for field in achievement_type.get("attributesSchema") or []:
            label = normalize_text(str(field.get("label") or ""))
            if label and label in normalized_document:
                matching_labels += 1
        score += min(0.2, matching_labels * 0.1)
        return min(1.0, score)


class GlobalCandidateClassifier:
    """Ranks candidate catalog document definitions against extracted document text."""

    @staticmethod
    def classify(document_text: str, catalog_definitions: list[dict[str, Any]]) -> dict[str, Any]:
        normalized_document = normalize_text(document_text)
        scores: list[tuple[dict[str, Any], float]] = []

        def match_factor(pattern: str) -> float:
            normalized_pattern = normalize_text(pattern)
            similarity = phrase_similarity(normalized_pattern, normalized_document)
            return similarity if similarity >= 0.82 else 0.0

        for def_item in catalog_definitions:
            profile = def_item.get("classificationProfile", {})
            required_patterns = profile.get("requiredPatterns", [])
            indicator_patterns = profile.get("indicatorPatterns", [])
            negative_patterns = profile.get("negativePatterns", [])

            score = 0.0
            has_required = True
            for req in required_patterns:
                factor = match_factor(req.get("pattern", ""))
                weight = req.get("weight", 0.3)
                if factor:
                    score += weight * factor
                else:
                    has_required = False

            if not has_required:
                scores.append((def_item, 0.0))
                continue

            for ind in indicator_patterns:
                factor = match_factor(ind.get("pattern", ""))
                weight = ind.get("weight", 0.1)
                if factor:
                    score += weight * factor

            for neg in negative_patterns:
                factor = match_factor(neg.get("pattern", ""))
                penalty = neg.get("penalty", 0.5)
                if factor:
                    score -= penalty * factor

            score = max(0.0, min(1.0, score))
            scores.append((def_item, score))

        scores.sort(key=lambda x: x[1], reverse=True)

        candidates = [
            {"definitionId": item[0]["definitionId"], "score": round(item[1], 2)}
            for item in scores
            if item[1] > 0
        ]

        top_profile = scores[0][0].get("classificationProfile", {}) if scores else {}
        target_threshold = top_profile.get("threshold", 0.85)
        if not candidates or scores[0][1] < target_threshold:
            return {
                "result": "UNKNOWN",
                "candidates": candidates,
                "selectedDefinitionId": None,
                "selectedDefinitionVersion": None,
            }

        top1_item, top1_score = scores[0]
        top2_score = scores[1][1] if len(scores) > 1 else 0.0
        margin = top1_score - top2_score

        target_margin = top1_item.get("classificationProfile", {}).get("margin", 0.15)
        if margin < target_margin and top2_score >= 0.70:
            return {
                "result": "AMBIGUOUS",
                "candidates": candidates,
                "selectedDefinitionId": None,
                "selectedDefinitionVersion": None,
            }

        return {
            "result": "MATCH",
            "candidates": candidates,
            "selectedDefinitionId": top1_item["definitionId"],
            "selectedDefinitionVersion": top1_item.get("version", 1),
        }
