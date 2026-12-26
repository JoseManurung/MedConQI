"""
MedConQI Biomedical Informatics FastAPI Microservice (app/main.py)
----------------------------------------------------------------
Exposes:
  - GET  /health
  - POST /analyze-intake
  - POST /triage
  - POST /predict-noshow
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.cnlp_fhir import build_fhir_r4_bundle
from app.noshow_predictor import load_or_initialize_model, predict_noshow_with_shap
from app.triage_guardrail import evaluate_triage

app = FastAPI(
    title="MedConQI Biomedical Informatics ML-Service",
    description="Clinical NLP (HL7 FHIR R4), Deterministic Red-Flag Triage, and SHAP No-Show Prediction",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event() -> None:
    """Ensure baseline no-show model artifact is initialized at boot."""
    load_or_initialize_model()


class NoShowRequest(BaseModel):
    age: int = Field(default=35, ge=0, le=120)
    lead_time_days: int = Field(default=3, ge=0)
    distance_km: float = Field(default=5.0, ge=0.0)
    no_show_history_count: int = Field(default=0, ge=0)
    chronic_conditions_count: int = Field(default=0, ge=0)
    has_caregiver_proxy: bool = False
    is_morning_slot: bool = True
    has_lab_report: bool = False
    estimated_duration_minutes: int = Field(default=15)


class TriageRequest(BaseModel):
    patient_complaint: str = ""
    lab_text: str = ""
    file_path: Optional[str] = None
    file_base64: Optional[str] = None
    document_name: Optional[str] = None
    requested_specialty: Optional[str] = None


class IntakeRequest(BaseModel):
    patient_complaint: str = ""
    lab_text: str = ""
    file_path: Optional[str] = None
    file_base64: Optional[str] = None
    document_name: Optional[str] = None
    requested_specialty: Optional[str] = None
    # Scheduling & demographic features for No-Show prediction
    age: int = Field(default=35, ge=0, le=120)
    lead_time_days: int = Field(default=3, ge=0)
    distance_km: float = Field(default=5.0, ge=0.0)
    no_show_history_count: int = Field(default=0, ge=0)
    chronic_conditions: List[str] = Field(default_factory=list)
    has_caregiver_proxy: bool = False
    is_morning_slot: bool = True


@app.get("/health")
def health_check() -> Dict[str, Any]:
    return {"status": "ok", "service": "MedConQI-ML-Service"}


@app.post("/triage")
def triage_endpoint(payload: TriageRequest) -> Dict[str, Any]:
    _, summary = build_fhir_r4_bundle(
        patient_complaint=payload.patient_complaint,
        lab_text=payload.lab_text,
        file_path=payload.file_path,
        file_base64=payload.file_base64,
        document_name=payload.document_name,
    )
    triage = evaluate_triage(
        patient_complaint=payload.patient_complaint,
        lab_text=payload.lab_text + "\n" + summary.get("extractedFileTextPreview", ""),
        extracted_summary=summary,
        requested_specialty=payload.requested_specialty,
    )
    return {"triageMetadata": triage, "clinicalSummary": summary}


@app.post("/predict-noshow")
def predict_noshow_endpoint(payload: NoShowRequest) -> Dict[str, Any]:
    return predict_noshow_with_shap(payload.model_dump())


@app.post("/analyze-intake")
def analyze_intake_endpoint(payload: IntakeRequest) -> Dict[str, Any]:
    fhir_bundle, summary = build_fhir_r4_bundle(
        patient_complaint=payload.patient_complaint,
        lab_text=payload.lab_text,
        file_path=payload.file_path,
        file_base64=payload.file_base64,
        document_name=payload.document_name,
    )

    combined_lab = "\n".join(
        p for p in [payload.lab_text, summary.get("extractedFileTextPreview", "")] if p
    )
    triage = evaluate_triage(
        patient_complaint=payload.patient_complaint,
        lab_text=combined_lab,
        extracted_summary=summary,
        requested_specialty=payload.requested_specialty,
    )

    has_lab = bool(
        payload.file_path
        or payload.file_base64
        or payload.lab_text.strip()
        or len(summary.get("observations", [])) > 0
    )

    noshow = predict_noshow_with_shap({
        "age": payload.age,
        "lead_time_days": payload.lead_time_days,
        "distance_km": payload.distance_km,
        "no_show_history_count": payload.no_show_history_count,
        "chronic_conditions_count": len(payload.chronic_conditions),
        "has_caregiver_proxy": payload.has_caregiver_proxy,
        "is_morning_slot": payload.is_morning_slot,
        "has_lab_report": has_lab,
        "estimated_duration_minutes": triage["estimatedDurationMinutes"],
    })

    return {
        "fhirBundle": fhir_bundle,
        "triageMetadata": triage,
        "noShowRisk": noshow,
        "clinicalSummary": summary,
    }
