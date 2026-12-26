"""Unit tests for MedConQI ML-Service endpoints and cNLP-to-FHIR logic."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.cnlp_fhir import build_fhir_r4_bundle
from app.noshow_predictor import predict_noshow_with_shap
from app.triage_guardrail import evaluate_triage


def test_negex_and_biomarker_fhir() -> None:
    bundle, summary = build_fhir_r4_bundle(
        patient_complaint="Patient reports frequent urination and fatigue, denies chest pain.",
        lab_text="HbA1c: 8.4 %, EGFR: positive, BRCA1/2: negative",
    )
    assert bundle["resourceType"] == "Bundle"
    assert bundle["type"] == "collection"
    conds = {c["display"]: c["polarity"] for c in summary["conditions"]}
    assert conds["Polyuria"] == "positive"
    assert conds["Chest pain"] == "negated"
    obs = {o["name"]: o for o in summary["observations"]}
    assert obs["HbA1c"]["loincCode"] == "4548-4"
    assert obs["HbA1c"]["isAbnormal"] is True
    assert obs["EGFR"]["loincCode"] == "21667-1"
    assert obs["EGFR"]["isAbnormal"] is True


def test_red_flag_guardrail() -> None:
    triage_rf = evaluate_triage(
        patient_complaint="Severe crushing chest pain radiating to left arm with shortness of breath."
    )
    assert triage_rf["isRedFlag"] is True
    assert triage_rf["estimatedDurationMinutes"] == 30

    triage_neg = evaluate_triage(
        patient_complaint="Mild headache, denies chest pain and no shortness of breath."
    )
    assert triage_neg["isRedFlag"] is False


def test_noshow_shap() -> None:
    res = predict_noshow_with_shap({
        "age": 26,
        "lead_time_days": 22,
        "distance_km": 18.5,
        "no_show_history_count": 2,
        "chronic_conditions_count": 0,
        "has_caregiver_proxy": False,
        "is_morning_slot": False,
        "has_lab_report": False,
        "estimated_duration_minutes": 15,
    })
    assert 0.0 <= res["probability"] <= 1.0
    assert res["riskLevel"] in {"LOW", "MEDIUM", "HIGH"}
    assert len(res["shapTopFactors"]) == 3


if __name__ == "__main__":
    test_negex_and_biomarker_fhir()
    test_red_flag_guardrail()
    test_noshow_shap()
    print("All ML-Service unit checks passed!")
