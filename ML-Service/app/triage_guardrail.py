"""
Deterministic Clinical Triage Guardrail (triage_guardrail.py)
-------------------------------------------------------------
1. Detects life-threatening emergency Red-Flag symptoms (respecting NegEx polarity).
2. Recommends the most appropriate clinical specialty based on symptoms & biomarkers.
3. Computes dynamic consultation slot durations (15, 25, or 30 minutes).
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional

from app.cnlp_fhir import detect_negex_polarity

RED_FLAG_RULES: List[Dict[str, Any]] = [
    {
        "pattern": r"\b(crushing chest pain|severe chest pain|chest pain radiating|nyeri dada hebat|nyeri dada menjalar|angina)\b",
        "reason": "Acute chest pain / suspected Acute Coronary Syndrome",
        "specialty": "Cardiology / Emergency Medicine",
    },
    {
        "pattern": r"\b(chest pain|nyeri dada)\b",
        "co_pattern": r"\b(sweating|shortness of breath|sesak napas|left arm|lengan kiri|dizziness|keringat dingin)\b",
        "reason": "Chest pain accompanied by autonomic or respiratory distress",
        "specialty": "Cardiology / Emergency Medicine",
    },
    {
        "pattern": r"\b(severe shortness of breath|cannot breathe|gasping|unable to speak|sesak napas berat|tidak bisa bernapas|gagal napas)\b",
        "reason": "Severe acute respiratory distress",
        "specialty": "Pulmonology / Emergency Medicine",
    },
    {
        "pattern": r"\b(loss of consciousness|unconscious|fainted|syncope|pingsan|tidak sadarkan diri|kejang|seizure)\b",
        "reason": "Loss of consciousness, syncope, or acute seizure",
        "specialty": "Neurology / Emergency Medicine",
    },
    {
        "pattern": r"\b(facial droop|slurred speech|sudden weakness|hemiparesis|stroke|wajah perot|bicara pelo|lumpuh mendadak)\b",
        "reason": "Acute focal neurological deficit (suspected stroke)",
        "specialty": "Neurology / Emergency Medicine",
    },
    {
        "pattern": r"\b(severe bleeding|hemorrhage|coughing up blood|vomiting blood|pendarahan hebat|muntah darah|batuk darah)\b",
        "reason": "Active major hemorrhage / hematemesis / hemoptysis",
        "specialty": "Emergency Medicine",
    },
    {
        "pattern": r"\b(anaphylaxis|swollen throat|tongue swelling|tenggorokan bengkak|syok anafilaksis)\b",
        "reason": "Suspected anaphylaxis / airway compromise",
        "specialty": "Emergency Medicine",
    },
    {
        "pattern": r"\b(suicidal|want to die|self[- ]harm|bunuh diri|menyakiti diri)\b",
        "reason": "Acute psychiatric / self-harm crisis",
        "specialty": "Emergency Medicine / Psychiatry",
    },
]

SPECIALTY_RULES: List[Dict[str, Any]] = [
    {
        "specialty": "Oncology",
        "keywords": ["egfr", "her2", "brca", "tumor", "cancer", "carcinoma", "breast lump", "benjolan payudara", "biopsy", "kanker", "onkologi"],
    },
    {
        "specialty": "Cardiology",
        "keywords": ["chest pain", "nyeri dada", "palpitations", "jantung berdebar", "troponin", "ldl", "hypertension", "hipertensi", "ecg", "ekg", "heart"],
    },
    {
        "specialty": "Endocrinology",
        "keywords": ["hba1c", "diabetes", "glucose", "gula darah", "tsh", "thyroid", "polyuria", "sering buang air kecil", "insulin", "tiroid"],
    },
    {
        "specialty": "Pulmonology",
        "keywords": ["shortness of breath", "sesak napas", "chronic cough", "batuk kronis", "asthma", "asma", "copd", "wheezing", "paru"],
    },
    {
        "specialty": "Neurology",
        "keywords": ["headache", "sakit kepala", "migraine", "dizziness", "pusing", "numbness", "kesemutan", "seizure", "stroke"],
    },
    {
        "specialty": "Internal Medicine",
        "keywords": ["fever", "demam", "creatinine", "kreatinin", "crp", "hemoglobin", "fatigue", "lemas", "abdominal pain", "nyeri perut"],
    },
]


def evaluate_triage(
    patient_complaint: str = "",
    lab_text: str = "",
    extracted_summary: Optional[Dict[str, Any]] = None,
    requested_specialty: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Run deterministic Red-Flag safety checks, specialty recommendation,
    and dynamic slot duration calculation (15, 25, or 30 minutes).
    """
    combined = "\n".join(p for p in [patient_complaint, lab_text] if p).strip()
    lower_text = combined.lower()

    red_flag_reasons: List[str] = []
    red_flag_specialty: Optional[str] = None

    for rule in RED_FLAG_RULES:
        regex = re.compile(rule["pattern"], re.IGNORECASE)
        for m in regex.finditer(combined):
            if detect_negex_polarity(combined, m.start(), m.end()) == "negated":
                continue
            if "co_pattern" in rule:
                co_m = re.search(rule["co_pattern"], combined, re.IGNORECASE)
                if not co_m or detect_negex_polarity(combined, co_m.start(), co_m.end()) == "negated":
                    continue
            if rule["reason"] not in red_flag_reasons:
                red_flag_reasons.append(rule["reason"])
                red_flag_specialty = rule["specialty"]

    is_red_flag = len(red_flag_reasons) > 0

    # Determine specialty from abnormal observations first, then keyword match
    observations = (extracted_summary or {}).get("observations", [])
    conditions = (extracted_summary or {}).get("conditions", [])

    specialty_scores: Dict[str, int] = {}
    reasons: List[str] = []

    for obs in observations:
        spec = obs.get("specialty")
        if spec:
            weight = 4 if obs.get("isAbnormal") else 2
            specialty_scores[spec] = specialty_scores.get(spec, 0) + weight
            if obs.get("isAbnormal"):
                reasons.append(f"Abnormal {obs['name']} ({obs['value']} {obs.get('unit', '')})")

    for rule in SPECIALTY_RULES:
        for kw in rule["keywords"]:
            m = re.search(rf"\b{re.escape(kw)}\b", lower_text)
            if m and detect_negex_polarity(combined, m.start(), m.end()) == "positive":
                spec = rule["specialty"]
                specialty_scores[spec] = specialty_scores.get(spec, 0) + 2

    if is_red_flag:
        recommended_specialty = red_flag_specialty or "Emergency Medicine"
        routing_reason = "EMERGENCY RED-FLAG DETECTED: " + "; ".join(red_flag_reasons)
    elif specialty_scores:
        recommended_specialty = max(specialty_scores, key=lambda k: specialty_scores[k])
        if reasons:
            routing_reason = f"Clinical routing to {recommended_specialty} based on {', '.join(reasons[:3])}."
        else:
            routing_reason = f"Symptom profile aligns with {recommended_specialty}."
    else:
        recommended_specialty = requested_specialty or "General Practice"
        routing_reason = "Standard primary consultation routing."

    # Dynamic slot duration calculation: strictly 15, 25, or 30 minutes
    pos_conds = sum(1 for c in conditions if c.get("polarity") == "positive")
    obs_count = len(observations)
    abnormal_count = sum(1 for o in observations if o.get("isAbnormal"))
    complexity_score = pos_conds + (obs_count * 2) + (abnormal_count * 3) + (1 if len(combined) > 180 else 0)

    if is_red_flag or complexity_score >= 6 or abnormal_count >= 2:
        estimated_duration = 30
    elif complexity_score >= 3 or obs_count >= 1 or pos_conds >= 2:
        estimated_duration = 25
    else:
        estimated_duration = 15

    return {
        "isRedFlag": is_red_flag,
        "redFlagReasons": red_flag_reasons,
        "recommendedSpecialty": recommended_specialty,
        "routingReason": routing_reason,
        "estimatedDurationMinutes": estimated_duration,
        "emergencyAdvisory": (
            "Immediate emergency evaluation required. Please proceed to the nearest Emergency Room (ER / IGD) or dial 119 / 112 rather than waiting for an outpatient slot."
            if is_red_flag
            else ""
        ),
    }
