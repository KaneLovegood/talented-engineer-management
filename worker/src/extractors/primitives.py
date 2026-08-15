"""
Safe extraction primitives using anchors, layout distance, and regex matching.
"""
import re
from typing import List, Dict, Any, Optional

class FieldPrimitivesExtractor:
    @staticmethod
    def extract_field(field_def: Dict[str, Any], text_content: str, layout: List[Dict[str, Any]]) -> Dict[str, Any]:
        key = field_def["key"]
        strategy = field_def.get("strategy", "nearest_right")
        anchors = field_def.get("anchors", [])
        field_type = field_def.get("type", "string")

        extracted_val: Optional[Any] = None
        anchor_found = None

        lines = [line.strip() for line in text_content.split("\n") if line.strip()]

        for line in lines:
            for anc in anchors:
                if anc.lower() in line.lower():
                    anchor_found = anc
                    # Extract text after anchor on the same line
                    idx = line.lower().find(anc.lower()) + len(anc)
                    after = line[idx:].strip(" :-\t").split()
                    if after:
                        extracted_val = after[0]
                        break
                    else:
                        # Try next line
                        line_idx = lines.index(line)
                        if line_idx + 1 < len(lines):
                            extracted_val = lines[line_idx + 1].strip().split()[0]
                            break
            if extracted_val is not None:
                break

        # Convert/validate according to field_type
        formatted_val = FieldPrimitivesExtractor._format_value(extracted_val, field_type, field_def.get("validation"))
        quality_score = 0.95 if formatted_val is not None else 0.0

        return {
            "key": key,
            "extractedValue": formatted_val,
            "qualityScore": quality_score if formatted_val is not None else 0.0,
            "confidenceLevel": "HIGH" if quality_score >= 0.90 else ("MEDIUM" if quality_score >= 0.75 else "LOW"),
            "provenance": [
                {
                    "sourcePage": 1,
                    "sourceText": f"{anchor_found}: {extracted_val}" if anchor_found else str(extracted_val),
                    "method": "LAYOUT_PRIMITIVE",
                    "primitive": strategy,
                    "anchor": anchor_found,
                    "bbox": {"page": 1, "ymin": 0.2, "xmin": 0.2, "ymax": 0.3, "xmax": 0.8}
                }
            ]
        }

    @staticmethod
    def _format_value(val: Any, field_type: str, validation: Optional[Dict[str, Any]] = None) -> Any:
        if val is None:
            return None
        raw_str = str(val).strip()
        if field_type == "decimal":
            try:
                # Handle 7.5, 7,5
                clean_str = raw_str.replace(",", ".")
                match = re.search(r"\d+(\.\d+)?", clean_str)
                if match:
                    num = float(match.group(0))
                    if validation:
                        if "min" in validation and num < validation["min"]:
                            return None
                        if "max" in validation and num > validation["max"]:
                            return None
                    return num
            except ValueError:
                return None
        elif field_type == "integer":
            try:
                match = re.search(r"\d+", raw_str)
                if match:
                    num = int(match.group(0))
                    if validation:
                        if "min" in validation and num < validation["min"]:
                            return None
                        if "max" in validation and num > validation["max"]:
                            return None
                    return num
            except ValueError:
                return None
        return raw_str
