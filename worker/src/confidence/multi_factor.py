"""
Multi-factor Quality Score Calculator & Critical Gate Evaluator.
"""
from typing import List, Dict, Any

class MultiFactorQualityCalculator:
    @staticmethod
    def calculate_overall(fields: List[Dict[str, Any]]) -> float:
        if not fields:
            return 0.0
        scores = [f.get("qualityScore", 0.0) for f in fields]
        return round(sum(scores) / len(scores), 2)

    @staticmethod
    def passes_critical_gates(fields: List[Dict[str, Any]], required_fields: List[str]) -> bool:
        field_map = {f["key"]: f for f in fields}
        for req in required_fields:
            item = field_map.get(req)
            if not item or item.get("extractedValue") is None or item.get("qualityScore", 0.0) < 0.85:
                return False
        return True
