"""
Explainable Appointment No-Show Predictor (noshow_predictor.py)
---------------------------------------------------------------
Auto-initializes and trains a baseline XGBoost/RandomForest classifier on synthetic
clinical scheduling data if models/noshow_model.joblib is missing, then computes
no-show probability, risk tier (LOW / MEDIUM / HIGH), and top SHAP feature explanations.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
import shap
from sklearn.ensemble import RandomForestClassifier
from xgboost import XGBClassifier

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "models" / "noshow_model.joblib"

FEATURE_COLUMNS: List[str] = [
    "age",
    "lead_time_days",
    "distance_km",
    "no_show_history_count",
    "chronic_conditions_count",
    "has_caregiver_proxy",
    "is_morning_slot",
    "has_lab_report",
    "estimated_duration_minutes",
]

FEATURE_LABELS: Dict[str, str] = {
    "age": "Patient age",
    "lead_time_days": "Booking lead time (days)",
    "distance_km": "Travel distance to clinic (km)",
    "no_show_history_count": "Prior missed appointments",
    "chronic_conditions_count": "Chronic condition burden",
    "has_caregiver_proxy": "Caregiver proxy accompaniment",
    "is_morning_slot": "Morning appointment window",
    "has_lab_report": "Uploaded pre-visit lab report",
    "estimated_duration_minutes": "Estimated slot duration (mins)",
}


def generate_synthetic_scheduling_data(n_samples: int = 1200, seed: int = 42) -> Tuple[pd.DataFrame, np.ndarray]:
    """Generate realistic clinical outpatient scheduling records for baseline training."""
    rng = np.random.default_rng(seed)

    age = rng.integers(18, 86, size=n_samples)
    lead_time_days = rng.integers(0, 35, size=n_samples)
    distance_km = np.round(rng.exponential(scale=8.5, size=n_samples), 1)
    no_show_history_count = rng.choice([0, 1, 2, 3, 4], size=n_samples, p=[0.65, 0.20, 0.09, 0.04, 0.02])
    chronic_conditions_count = rng.choice([0, 1, 2, 3], size=n_samples, p=[0.45, 0.30, 0.18, 0.07])
    has_caregiver_proxy = rng.choice([0, 1], size=n_samples, p=[0.78, 0.22])
    is_morning_slot = rng.choice([0, 1], size=n_samples, p=[0.45, 0.55])
    has_lab_report = rng.choice([0, 1], size=n_samples, p=[0.60, 0.40])
    estimated_duration_minutes = rng.choice([15, 25, 30], size=n_samples, p=[0.50, 0.30, 0.20])

    # Clinical log-odds model for realistic no-show patterns
    logit = (
        -2.05
        + 0.065 * lead_time_days
        + 0.045 * np.minimum(distance_km, 40.0)
        + 0.95 * no_show_history_count
        - 0.014 * (age - 30)
        - 0.35 * chronic_conditions_count
        - 0.60 * has_caregiver_proxy
        - 0.25 * is_morning_slot
        - 0.55 * has_lab_report
    )
    probs = 1.0 / (1.0 + np.exp(-logit))
    y = rng.binomial(1, probs)

    df = pd.DataFrame({
        "age": age,
        "lead_time_days": lead_time_days,
        "distance_km": distance_km,
        "no_show_history_count": no_show_history_count,
        "chronic_conditions_count": chronic_conditions_count,
        "has_caregiver_proxy": has_caregiver_proxy,
        "is_morning_slot": is_morning_slot,
        "has_lab_report": has_lab_report,
        "estimated_duration_minutes": estimated_duration_minutes,
    })
    return df, y


def train_and_save_baseline_model(model_path: Path = MODEL_PATH) -> Dict[str, Any]:
    """Train an XGBoost classifier (with RandomForest fallback) and persist to joblib."""
    model_path.parent.mkdir(parents=True, exist_ok=True)
    X, y = generate_synthetic_scheduling_data()

    try:
        clf = XGBClassifier(
            n_estimators=80,
            max_depth=4,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=42,
        )
        clf.fit(X, y)
        model_type = "xgboost"
    except Exception:
        clf = RandomForestClassifier(
            n_estimators=100,
            max_depth=6,
            random_state=42,
        )
        clf.fit(X, y)
        model_type = "random_forest"

    artifact = {
        "model": clf,
        "model_type": model_type,
        "feature_columns": FEATURE_COLUMNS,
        "feature_means": X.mean().to_dict(),
    }
    joblib.dump(artifact, model_path)
    return artifact


def load_or_initialize_model() -> Dict[str, Any]:
    """Load saved .joblib artifact or auto-initialize on first run."""
    if MODEL_PATH.exists():
        try:
            artifact = joblib.load(MODEL_PATH)
            if "model" in artifact and "feature_columns" in artifact:
                return artifact
        except Exception:
            pass
    return train_and_save_baseline_model(MODEL_PATH)


_MODEL_ARTIFACT: Optional[Dict[str, Any]] = None
_SHAP_EXPLAINER: Optional[Any] = None


def _get_model_and_explainer() -> Tuple[Dict[str, Any], Optional[Any]]:
    global _MODEL_ARTIFACT, _SHAP_EXPLAINER
    if _MODEL_ARTIFACT is None:
        _MODEL_ARTIFACT = load_or_initialize_model()
        try:
            _SHAP_EXPLAINER = shap.TreeExplainer(_MODEL_ARTIFACT["model"])
        except Exception:
            _SHAP_EXPLAINER = None
    return _MODEL_ARTIFACT, _SHAP_EXPLAINER


def _format_factor_label(feature: str, value: float) -> str:
    if feature == "lead_time_days":
        return f"{int(value)}-day booking lead time"
    if feature == "distance_km":
        return f"{value:.1f} km distance to clinic"
    if feature == "no_show_history_count":
        return f"{int(value)} prior missed appointment(s)"
    if feature == "age":
        return f"Patient age {int(value)}"
    if feature == "chronic_conditions_count":
        return f"{int(value)} chronic condition(s)"
    if feature == "has_caregiver_proxy":
        return "Caregiver proxy enabled" if value >= 1 else "No caregiver proxy"
    if feature == "is_morning_slot":
        return "Morning slot" if value >= 1 else "Afternoon/evening slot"
    if feature == "has_lab_report":
        return "Pre-visit lab report attached" if value >= 1 else "No pre-visit lab report"
    if feature == "estimated_duration_minutes":
        return f"{int(value)}-min estimated slot"
    return FEATURE_LABELS.get(feature, feature)


def predict_noshow_with_shap(features: Dict[str, Any]) -> Dict[str, Any]:
    """Predict no-show probability, risk tier, and top SHAP contributors."""
    artifact, explainer = _get_model_and_explainer()
    model = artifact["model"]

    row = {
        "age": float(features.get("age", 35)),
        "lead_time_days": float(max(0, features.get("lead_time_days", 3))),
        "distance_km": float(max(0.0, features.get("distance_km", 5.0))),
        "no_show_history_count": float(max(0, features.get("no_show_history_count", 0))),
        "chronic_conditions_count": float(max(0, features.get("chronic_conditions_count", 0))),
        "has_caregiver_proxy": 1.0 if features.get("has_caregiver_proxy") else 0.0,
        "is_morning_slot": 1.0 if features.get("is_morning_slot", True) else 0.0,
        "has_lab_report": 1.0 if features.get("has_lab_report") else 0.0,
        "estimated_duration_minutes": float(features.get("estimated_duration_minutes", 15)),
    }
    X_df = pd.DataFrame([row], columns=FEATURE_COLUMNS)

    prob = float(model.predict_proba(X_df)[0][1])
    prob = round(min(max(prob, 0.01), 0.99), 4)

    if prob >= 0.55:
        risk_level = "HIGH"
    elif prob >= 0.28:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    shap_contributions: List[Tuple[str, float]] = []
    if explainer is not None:
        try:
            shap_vals = explainer.shap_values(X_df)
            if isinstance(shap_vals, list):
                vals = np.asarray(shap_vals[1][0], dtype=float)
            else:
                arr = np.asarray(shap_vals, dtype=float)
                vals = arr[0, :, 1] if arr.ndim == 3 else arr[0]
            for idx, col in enumerate(FEATURE_COLUMNS):
                shap_contributions.append((col, float(vals[idx])))
        except Exception:
            shap_contributions = []

    if not shap_contributions:
        # Deterministic perturbation fallback if SHAP explainer fails
        means = artifact.get("feature_means", {})
        for col in FEATURE_COLUMNS:
            baseline_df = X_df.copy()
            baseline_df[col] = means.get(col, 0.0)
            base_prob = float(model.predict_proba(baseline_df)[0][1])
            shap_contributions.append((col, prob - base_prob))

    shap_contributions.sort(key=lambda item: abs(item[1]), reverse=True)
    top_factors = [
        {
            "feature": feat,
            "impact": f"{val:+.2f}",
            "label": _format_factor_label(feat, row[feat]),
        }
        for feat, val in shap_contributions[:3]
    ]

    return {
        "probability": prob,
        "riskLevel": risk_level,
        "shapTopFactors": top_factors,
        "modelType": artifact.get("model_type", "xgboost"),
    }
