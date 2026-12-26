"""
Clinical NLP to HL7 FHIR R4 Transformer (cnlp_fhir.py)
----------------------------------------------------
Extracts clinical conditions with NegEx polarity detection and quantitative/qualitative
biomarker observations mapped to standardized LOINC codes from patient complaints
and uploaded PDF/text lab reports.
"""

from __future__ import annotations

import base64
import io
import json
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from pypdf import PdfReader

BASE_DIR = Path(__file__).resolve().parent.parent
LOINC_DICT_PATH = BASE_DIR / "models" / "loinc_biomarkers.json"

with open(LOINC_DICT_PATH, "r", encoding="utf-8") as f:
    BIOMARKER_CATALOG: List[Dict[str, Any]] = json.load(f)["biomarkers"]

# Bilingual (English + Bahasa Indonesia) clinical symptom dictionary mapped to SNOMED CT-style codes
SYMPTOM_LEXICON: List[Dict[str, str]] = [
    {"term": "chest pain", "code": "29857009", "display": "Chest pain"},
    {"term": "nyeri dada", "code": "29857009", "display": "Chest pain"},
    {"term": "shortness of breath", "code": "267036007", "display": "Dyspnea"},
    {"term": "difficulty breathing", "code": "267036007", "display": "Dyspnea"},
    {"term": "sesak napas", "code": "267036007", "display": "Dyspnea"},
    {"term": "fever", "code": "386661006", "display": "Fever"},
    {"term": "demam", "code": "386661006", "display": "Fever"},
    {"term": "headache", "code": "25064002", "display": "Headache"},
    {"term": "sakit kepala", "code": "25064002", "display": "Headache"},
    {"term": "dizziness", "code": "404640003", "display": "Dizziness"},
    {"term": "pusing", "code": "404640003", "display": "Dizziness"},
    {"term": "cough", "code": "49727002", "display": "Cough"},
    {"term": "batuk", "code": "49727002", "display": "Cough"},
    {"term": "fatigue", "code": "84229001", "display": "Fatigue"},
    {"term": "lemas", "code": "84229001", "display": "Fatigue"},
    {"term": "nausea", "code": "422587007", "display": "Nausea"},
    {"term": "mual", "code": "422587007", "display": "Nausea"},
    {"term": "palpitations", "code": "80313002", "display": "Palpitations"},
    {"term": "jantung berdebar", "code": "80313002", "display": "Palpitations"},
    {"term": "blurred vision", "code": "246636008", "display": "Blurred vision"},
    {"term": "pandangan kabur", "code": "246636008", "display": "Blurred vision"},
    {"term": "frequent urination", "code": "162116003", "display": "Polyuria"},
    {"term": "sering buang air kecil", "code": "162116003", "display": "Polyuria"},
    {"term": "weight loss", "code": "89362005", "display": "Unintended weight loss"},
    {"term": "penurunan berat badan", "code": "89362005", "display": "Unintended weight loss"},
    {"term": "breast lump", "code": "89164003", "display": "Breast lump"},
    {"term": "benjolan payudara", "code": "89164003", "display": "Breast lump"},
    {"term": "chronic cough", "code": "68154008", "display": "Chronic cough"},
    {"term": "batuk kronis", "code": "68154008", "display": "Chronic cough"},
    {"term": "abdominal pain", "code": "21522001", "display": "Abdominal pain"},
    {"term": "nyeri perut", "code": "21522001", "display": "Abdominal pain"},
    {"term": "joint pain", "code": "57676002", "display": "Arthralgia"},
    {"term": "nyeri sendi", "code": "57676002", "display": "Arthralgia"},
    {"term": "numbness", "code": "44077006", "display": "Numbness"},
    {"term": "kesemutan", "code": "44077006", "display": "Numbness"},
    {"term": "hypertension", "code": "38341003", "display": "Hypertension"},
    {"term": "hipertensi", "code": "38341003", "display": "Hypertension"},
    {"term": "diabetes", "code": "73211009", "display": "Diabetes mellitus"},
]

PRE_NEGEX_TRIGGERS = [
    "no", "not", "denies", "denied", "without", "absent", "absence of",
    "negative for", "ruled out", "rule out", "free of", "never had",
    "tidak ada", "tidak", "menyangkal", "tanpa", "negatif", "bukan",
]

POST_NEGEX_TRIGGERS = [
    "not present", "absent", "ruled out", "unlikely", "negated", "negative",
    "tidak ditemukan", "disangkal",
]

CLAUSE_BOUNDARIES = re.compile(r"[.;,\n]|\bbut\b|\bhowever\b|\bnamun\b|\btetapi\b", re.IGNORECASE)


def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> str:
    """Extract text safely from raw PDF bytes using pypdf."""
    if not pdf_bytes:
        return ""
    try:
        reader = PdfReader(io.BytesIO(pdf_bytes))
        pages_text = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages_text).strip()
    except Exception:
        return ""


def extract_text_from_file(
    file_path: Optional[str] = None,
    file_base64: Optional[str] = None,
    document_name: Optional[str] = None,
) -> str:
    """
    Read text safely from uploaded clinical documents:
      - PDF (.pdf): extracted via pypdf.
      - Plain text (.txt): decoded as UTF-8.
      - Images (.png, .jpg, .jpeg) & Office documents (.doc, .docx):
        OCR/vision extraction and python-docx parsing are STAGED for a future
        ML-Service release. These files are accepted and stored safely by the
        Backend for direct physician download, and return empty text here so
        binary bytes are never misparsed as UTF-8.
    """
    image_exts = {".png", ".jpg", ".jpeg", ".webp"}
    staged_doc_exts = {".doc", ".docx"}
    ext = os.path.splitext(document_name or file_path or "")[1].lower()

    if ext in image_exts or ext in staged_doc_exts:
        return ""

    if file_base64:
        try:
            raw = base64.b64decode(file_base64)
            if raw[:4] == b"%PDF":
                return extract_text_from_pdf_bytes(raw)
            # Guard against raw image/zip-docx magic bytes even if extension was omitted
            if raw[:4] in {b"\x89PNG", b"PK\x03\x04"} or raw[:3] == b"\xff\xd8\xff":
                return ""
            return raw.decode("utf-8", errors="ignore")
        except Exception:
            return ""

    if file_path and os.path.exists(file_path):
        if ext == ".pdf":
            with open(file_path, "rb") as f:
                return extract_text_from_pdf_bytes(f.read())
        try:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                return f.read()
        except Exception:
            return ""
    return ""


def detect_negex_polarity(text: str, match_start: int, match_end: int) -> str:
    """
    Lightweight NegEx polarity classifier within the local clause window.
    Returns 'negated' if a pre- or post-negation trigger applies, else 'positive'.
    """
    # Restrict window to current clause
    pre_slice = text[max(0, match_start - 55):match_start]
    last_boundary = None
    for m in CLAUSE_BOUNDARIES.finditer(pre_slice):
        last_boundary = m.end()
    if last_boundary is not None:
        pre_slice = pre_slice[last_boundary:]

    post_slice = text[match_end:min(len(text), match_end + 35)]
    first_boundary = CLAUSE_BOUNDARIES.search(post_slice)
    if first_boundary:
        post_slice = post_slice[:first_boundary.start()]

    pre_lower = pre_slice.lower()
    post_lower = post_slice.lower()

    for trig in PRE_NEGEX_TRIGGERS:
        if re.search(rf"\b{re.escape(trig)}\b", pre_lower):
            return "negated"
    for trig in POST_NEGEX_TRIGGERS:
        if re.search(rf"\b{re.escape(trig)}\b", post_lower):
            return "negated"
    return "positive"


def extract_conditions(text: str) -> List[Dict[str, Any]]:
    """Extract clinical conditions/symptoms with NegEx polarity."""
    if not text:
        return []
    found: Dict[str, Dict[str, Any]] = {}
    lower_text = text.lower()

    for item in SYMPTOM_LEXICON:
        term = item["term"]
        for m in re.finditer(rf"\b{re.escape(term)}\b", lower_text):
            polarity = detect_negex_polarity(text, m.start(), m.end())
            key = f"{item['code']}:{polarity}"
            # If positive appears anywhere, positive takes precedence over negated
            if item["display"] in found:
                if found[item["display"]]["polarity"] == "negated" and polarity == "positive":
                    found[item["display"]]["polarity"] = "positive"
                continue
            found[item["display"]] = {
                "term": m.group(0),
                "code": item["code"],
                "display": item["display"],
                "polarity": polarity,
            }
            _ = key
    return list(found.values())


def extract_biomarkers(text: str) -> List[Dict[str, Any]]:
    """Extract quantitative and qualitative biomarkers mapped to LOINC codes."""
    if not text:
        return []
    observations: List[Dict[str, Any]] = []
    seen_names = set()

    for bm in BIOMARKER_CATALOG:
        if bm["name"] in seen_names:
            continue
        alias_pattern = "|".join(re.escape(a) for a in sorted(bm["aliases"], key=len, reverse=True))
        if bm.get("qualitative"):
            qual_regex = re.compile(
                rf"\b(?P<alias>{alias_pattern})\b\s*[:=\-]?\s*(?P<status>positive|negative|detected|not\s+detected|mutated|wild[\-\s]?type|amplified|equivocal|positif|negatif|\+|\-|\d\+)?",
                re.IGNORECASE,
            )
            m = qual_regex.search(text)
            if m:
                raw_status = (m.group("status") or "detected").strip().lower()
                polarity = detect_negex_polarity(text, m.start(), m.end())
                is_abnormal = (
                    polarity == "positive"
                    and any(k in raw_status for k in ["positive", "detected", "mutated", "amplified", "positif", "+", "3+"])
                    and "not detected" not in raw_status
                )
                interpretation = "ABNORMAL_POSITIVE" if is_abnormal else ("NEGATIVE" if "neg" in raw_status or "not" in raw_status or polarity == "negated" else "INDETERMINATE")
                observations.append({
                    "name": bm["name"],
                    "loincCode": bm["loinc_code"],
                    "loincDisplay": bm["loinc_display"],
                    "value": raw_status.upper() if raw_status else "DETECTED",
                    "unit": bm["unit"],
                    "interpretation": interpretation,
                    "isAbnormal": is_abnormal,
                    "specialty": bm["specialty"],
                })
                seen_names.add(bm["name"])
        else:
            num_regex = re.compile(
                rf"\b(?P<alias>{alias_pattern})\b\s*[:=\-]?\s*(?P<val>\d+(?:[.,]\d+)?)\s*(?P<unit>%|mg/dl|g/dl|ng/ml|mg/l|miu/l|u/l)?",
                re.IGNORECASE,
            )
            m = num_regex.search(text)
            if m:
                val_str = m.group("val").replace(",", ".")
                val = float(val_str)
                ref_low = bm.get("ref_low", 0.0)
                ref_high = bm.get("ref_high", 99999.0)
                if val > ref_high:
                    interp = "HIGH"
                    is_abnormal = True
                elif val < ref_low:
                    interp = "LOW"
                    is_abnormal = True
                else:
                    interp = "NORMAL"
                    is_abnormal = False

                observations.append({
                    "name": bm["name"],
                    "loincCode": bm["loinc_code"],
                    "loincDisplay": bm["loinc_display"],
                    "value": val,
                    "unit": m.group("unit") or bm["unit"],
                    "referenceRange": f"{ref_low} - {ref_high} {bm['unit']}",
                    "interpretation": interp,
                    "isAbnormal": is_abnormal,
                    "specialty": bm["specialty"],
                })
                seen_names.add(bm["name"])

    return observations


def build_fhir_r4_bundle(
    patient_complaint: str = "",
    lab_text: str = "",
    file_path: Optional[str] = None,
    file_base64: Optional[str] = None,
    document_name: Optional[str] = None,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """
    Construct a standardized HL7 FHIR R4 collection Bundle containing Condition,
    Observation, and Provenance resources, alongside extracted metadata.
    """
    extracted_file_text = extract_text_from_file(
        file_path=file_path,
        file_base64=file_base64,
        document_name=document_name,
    )
    combined_text = "\n".join(part for part in [patient_complaint, lab_text, extracted_file_text] if part).strip()

    conditions = extract_conditions(combined_text)
    observations = extract_biomarkers(combined_text)

    now_iso = datetime.now(timezone.utc).isoformat()
    entries: List[Dict[str, Any]] = []

    for cond in conditions:
        cond_id = f"cond-{uuid.uuid4().hex[:8]}"
        verification_code = "refuted" if cond["polarity"] == "negated" else "confirmed"
        entries.append({
            "fullUrl": f"urn:uuid:{cond_id}",
            "resource": {
                "resourceType": "Condition",
                "id": cond_id,
                "clinicalStatus": {
                    "coding": [{
                        "system": "http://terminology.hl7.org/CodeSystem/condition-clinical",
                        "code": "inactive" if cond["polarity"] == "negated" else "active",
                    }]
                },
                "verificationStatus": {
                    "coding": [{
                        "system": "http://terminology.hl7.org/CodeSystem/condition-ver-status",
                        "code": verification_code,
                    }]
                },
                "code": {
                    "coding": [{
                        "system": "http://snomed.info/sct",
                        "code": cond["code"],
                        "display": cond["display"],
                    }],
                    "text": cond["display"],
                },
                "extension": [{
                    "url": "https://medconqi.org/fhir/StructureDefinition/negex-polarity",
                    "valueString": cond["polarity"],
                }],
            },
        })

    for obs in observations:
        obs_id = f"obs-{uuid.uuid4().hex[:8]}"
        resource: Dict[str, Any] = {
            "resourceType": "Observation",
            "id": obs_id,
            "status": "final",
            "category": [{
                "coding": [{
                    "system": "http://terminology.hl7.org/CodeSystem/observation-category",
                    "code": "laboratory",
                    "display": "Laboratory",
                }]
            }],
            "code": {
                "coding": [{
                    "system": "http://loinc.org",
                    "code": obs["loincCode"],
                    "display": obs["loincDisplay"],
                }],
                "text": obs["name"],
            },
            "effectiveDateTime": now_iso,
            "interpretation": [{
                "coding": [{
                    "system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation",
                    "code": "A" if obs["isAbnormal"] else "N",
                    "display": obs["interpretation"],
                }]
            }],
        }
        if isinstance(obs["value"], (int, float)):
            resource["valueQuantity"] = {
                "value": obs["value"],
                "unit": obs["unit"],
                "system": "http://unitsofmeasure.org",
            }
            if obs.get("referenceRange"):
                resource["referenceRange"] = [{"text": obs["referenceRange"]}]
        else:
            resource["valueString"] = str(obs["value"])

        entries.append({
            "fullUrl": f"urn:uuid:{obs_id}",
            "resource": resource,
        })

    prov_id = f"prov-{uuid.uuid4().hex[:8]}"
    entries.append({
        "fullUrl": f"urn:uuid:{prov_id}",
        "resource": {
            "resourceType": "Provenance",
            "id": prov_id,
            "recorded": now_iso,
            "activity": {
                "coding": [{
                    "system": "http://terminology.hl7.org/CodeSystem/v3-DataOperation",
                    "code": "CREATE",
                    "display": "MedConQI cNLP-to-FHIR Extraction",
                }]
            },
            "entity": [{
                "role": "source",
                "what": {
                    "display": document_name or ("Uploaded Lab Report" if extracted_file_text else "Patient Intake Form")
                },
            }],
        },
    })

    fhir_bundle = {
        "resourceType": "Bundle",
        "id": f"bundle-{uuid.uuid4().hex[:10]}",
        "type": "collection",
        "timestamp": now_iso,
        "total": len(entries),
        "entries": entries,
    }

    summary = {
        "combinedTextLength": len(combined_text),
        "extractedFileTextPreview": extracted_file_text[:400] if extracted_file_text else "",
        "conditions": conditions,
        "observations": observations,
        "positiveConditionsCount": sum(1 for c in conditions if c["polarity"] == "positive"),
        "negatedConditionsCount": sum(1 for c in conditions if c["polarity"] == "negated"),
        "abnormalObservationsCount": sum(1 for o in observations if o["isAbnormal"]),
    }
    return fhir_bundle, summary
