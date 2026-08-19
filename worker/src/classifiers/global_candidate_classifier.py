"""
Global Candidate Classifier with threshold and margin gating.
"""
from typing import List, Dict, Any, Tuple

from src.classifiers.achievement_type_classifier import normalize_text, phrase_similarity

class GlobalCandidateClassifier:
    @staticmethod
    def classify(document_text: str, catalog_definitions: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Ranks candidate definitions against document_text.
        Returns:
        {
          "result": "MATCH" | "UNKNOWN" | "AMBIGUOUS" | "UNSUPPORTED",
          "candidates": [{"definitionId": "DOCUMENT_KIND", "score": 0.95}],
          "selectedDefinitionId": "DOCUMENT_KIND",
          "selectedDefinitionVersion": 1
        }
        """
        normalized_document = normalize_text(document_text)
        scores: List[Tuple[Dict[str, Any], float]] = []

        def match_factor(pattern: str) -> float:
            normalized_pattern = normalize_text(pattern)
            similarity = phrase_similarity(normalized_pattern, normalized_document)
            return similarity if similarity >= 0.82 else 0.0

        for def_item in catalog_definitions:
            profile = def_item.get("classificationProfile", {})
            required_patterns = profile.get("requiredPatterns", [])
            indicator_patterns = profile.get("indicatorPatterns", [])
            negative_patterns = profile.get("negativePatterns", [])

            # Calculate match score
            score = 0.0
            
            # Check required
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

        # Sort by score descending
        scores.sort(key=lambda x: x[1], reverse=True)

        candidates = [
            {"definitionId": item[0]["definitionId"], "score": round(item[1], 2)}
            for item in scores if item[1] > 0
        ]

        top_profile = scores[0][0].get("classificationProfile", {}) if scores else {}
        target_threshold = top_profile.get("threshold", 0.85)
        if not candidates or scores[0][1] < target_threshold:
            return {
                "result": "UNKNOWN",
                "candidates": candidates,
                "selectedDefinitionId": None,
                "selectedDefinitionVersion": None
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
                "selectedDefinitionVersion": None
            }

        return {
            "result": "MATCH",
            "candidates": candidates,
            "selectedDefinitionId": top1_item["definitionId"],
            "selectedDefinitionVersion": top1_item.get("version", 1)
        }
