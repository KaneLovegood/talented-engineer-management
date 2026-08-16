"""
Evidence-based Identity Policy Resolver.
Returns MATCH, PARTIAL_MATCH, MISMATCH, INSUFFICIENT_EVIDENCE, or NOT_APPLICABLE.
"""
from typing import Dict, Any, List

class IdentityResolver:
    @staticmethod
    def resolve(identity_policy: Dict[str, Any], extracted_fields: List[Dict[str, Any]], student_info: Dict[str, Any]) -> Dict[str, Any]:
        required_evidence = identity_policy.get("requiredEvidence", [])
        evidence_results = []
        field_map = {f["key"]: f.get("extractedValue") for f in extracted_fields}

        matched_count = 0
        total_required = len(required_evidence)

        for ev in required_evidence:
            ev_type = ev.get("type")
            match_mode = ev.get("match", "NORMALIZED")

            if ev_type == "NAME":
                extracted_name = str(field_map.get("candidate_name") or field_map.get("student_name") or "").strip().upper()
                expected_name = str(student_info.get("name") or "").strip().upper()
                if extracted_name and expected_name:
                    if extracted_name == expected_name or extracted_name in expected_name or expected_name in extracted_name:
                        matched_count += 1
                        evidence_results.append({"type": "NAME", "status": "MATCH", "extracted": extracted_name, "expected": expected_name})
                    else:
                        evidence_results.append({"type": "NAME", "status": "MISMATCH", "extracted": extracted_name, "expected": expected_name})
                else:
                    evidence_results.append({"type": "NAME", "status": "INSUFFICIENT", "extracted": extracted_name, "expected": expected_name})

        if total_required == 0:
            return {"outcome": "NOT_APPLICABLE", "evidence": evidence_results}

        if matched_count == total_required:
            return {"outcome": "MATCH", "evidence": evidence_results}
        elif matched_count > 0:
            return {"outcome": "PARTIAL_MATCH", "evidence": evidence_results}
        else:
            return {"outcome": "INSUFFICIENT_EVIDENCE", "evidence": evidence_results}
