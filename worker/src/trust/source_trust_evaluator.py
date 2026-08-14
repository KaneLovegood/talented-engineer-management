"""
Evidence-based Source Trust Evaluator.
"""
from typing import Dict, Any

class SourceTrustEvaluator:
    @staticmethod
    def evaluate(upload_metadata: Dict[str, Any]) -> Dict[str, Any]:
        channel = upload_metadata.get("channel", "STUDENT_PORTAL")
        mime = upload_metadata.get("mime", "application/pdf")
        
        evidence = []
        if channel == "INTERNAL_PORTAL":
            level = "VERIFIED_INTERNAL"
            evidence.append({"rule": "AUTHENTICATED_INTERNAL_PORTAL", "passed": True})
        elif upload_metadata.get("hasDigitalSignature"):
            level = "SIGNED_EXTERNAL"
            evidence.append({"rule": "DIGITAL_SIGNATURE_VALID", "passed": True})
        else:
            level = "SELF_UPLOADED"
            evidence.append({"rule": "STUDENT_SELF_UPLOAD", "passed": True})

        return {
            "level": level,
            "evidence": evidence
        }
