"""
Training & Evaluation Script for MedConQI No-Show Model (experiments/train_noshow_model.py)
Computes ROC-AUC and PR-AUC on held-out split and exports models/noshow_model.joblib.
"""

from __future__ import annotations

import sys
from pathlib import Path

from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.model_selection import train_test_split

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.noshow_predictor import (
    MODEL_PATH,
    generate_synthetic_scheduling_data,
    train_and_save_baseline_model,
)


def main() -> None:
    X, y = generate_synthetic_scheduling_data(n_samples=2000, seed=42)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, stratify=y, random_state=42
    )
    artifact = train_and_save_baseline_model(MODEL_PATH)
    model = artifact["model"]
    probs = model.predict_proba(X_test)[:, 1]

    roc = roc_auc_score(y_test, probs)
    pr = average_precision_score(y_test, probs)

    print(f"Model Type : {artifact['model_type']}")
    print(f"Saved To   : {MODEL_PATH}")
    print(f"ROC-AUC    : {roc:.4f}")
    print(f"PR-AUC     : {pr:.4f}")


if __name__ == "__main__":
    main()
