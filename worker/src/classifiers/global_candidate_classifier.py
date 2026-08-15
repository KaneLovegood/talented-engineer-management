"""
Global Candidate Classifier with threshold and margin gating.
"""
from typing import List, Dict, Any, Tuple

class GlobalCandidateClassifier:
    @staticmethod
    def classify(document_text: str, catalog_definitions: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Ranks candidate definitions against document_text.
        Returns:
        {
          "result": "MATCH" | "UNKNOWN" | "AMBIGUOUS" | "UNSUPPORTED",
          "candidates": [{"definitionId": "IELTS", "score": 0.95}],
          "selectedDefinitionId": "IELTS",
          "selectedDefinitionVersion": 1
        }
        """
        text_upper = " ".join(document_text.upper().split())
        scores: List[Tuple[Dict[str, Any], float]] = []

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
                pat = " ".join(req.get("pattern", "").upper().split())
                weight = req.get("weight", 0.3)
                if pat in text_upper:
                    score += weight
                else:
                    has_required = False

            if not has_required:
                scores.append((def_item, 0.0))
                continue

            for ind in indicator_patterns:
                pat = " ".join(ind.get("pattern", "").upper().split())
                weight = ind.get("weight", 0.1)
                if pat in text_upper:
                    score += weight

            for neg in negative_patterns:
                pat = " ".join(neg.get("pattern", "").upper().split())
                penalty = neg.get("penalty", 0.5)
                if pat in text_upper:
                    score -= penalty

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
