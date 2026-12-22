"""
ResQnow - AI Accident Severity Classification Agent (Training Script)
=====================================================================
DEMONSTRATION MODEL NOTICE:
This script generates a SYNTHETIC demonstration dataset (NOT real-world crash data)
based on reasonable automotive telemetry ranges, trains a Multinomial Logistic
Regression classifier using scikit-learn, evaluates it on a held-out test set,
and exports the learned model parameters to JSON for fast, zero-dependency
inference inside the Node.js backend.

Classes:
  - Minor    : Low-speed / low-g impact or mild sudden braking
  - Moderate : Medium-speed / noticeable impact or sharp deceleration
  - Severe   : High-speed / high-g impact, abrupt standstill, or major rollover tilt

Features (all available in ResQnow telemetry):
  1. speedBeforeKmh  : Vehicle speed immediately before impact (km/h)
  2. accelMagnitudeG : Peak resultant 3D acceleration spike (g-force)
  3. speedDropKmh    : Sudden deceleration / drop in velocity (km/h)
  4. tiltAngleDeg    : Max pitch/roll tilt angle from gyroscope (degrees)
"""

import json
import os
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.preprocessing import StandardScaler

RANDOM_SEED = 42
SAMPLES_PER_CLASS = 200
FEATURE_NAMES = [
    "speedBeforeKmh",
    "accelMagnitudeG",
    "speedDropKmh",
    "tiltAngleDeg",
]
CLASS_LABELS = ["Minor", "Moderate", "Severe"]

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(BASE_DIR, "dataset", "synthetic_accident_dataset.csv")
MODEL_PATH = os.path.join(BASE_DIR, "model", "severity_model.json")


def generate_synthetic_dataset(seed: int = RANDOM_SEED) -> pd.DataFrame:
    """Create a clearly labeled synthetic demonstration dataset."""
    rng = np.random.default_rng(seed)
    rows = []

    # Distributions include overlap so the model learns realistic boundaries
    # rather than trivially memorizing separated buckets.
    class_specs = {
        "Minor": {
            "speed_mean": 34.0, "speed_std": 11.0, "speed_min": 10.0, "speed_max": 62.0,
            "accel_mean": 2.1,  "accel_std": 0.45, "accel_min": 1.2,  "accel_max": 3.2,
            "drop_ratio_mean": 0.55, "drop_ratio_std": 0.16,
            "tilt_mean": 8.0,   "tilt_std": 6.0,   "tilt_min": 0.0,   "tilt_max": 28.0,
        },
        "Moderate": {
            "speed_mean": 58.0, "speed_std": 12.0, "speed_min": 32.0, "speed_max": 85.0,
            "accel_mean": 3.3,  "accel_std": 0.55, "accel_min": 2.2,  "accel_max": 4.6,
            "drop_ratio_mean": 0.78, "drop_ratio_std": 0.12,
            "tilt_mean": 22.0,  "tilt_std": 11.0,  "tilt_min": 2.0,   "tilt_max": 52.0,
        },
        "Severe": {
            "speed_mean": 86.0, "speed_std": 16.0, "speed_min": 55.0, "speed_max": 135.0,
            "accel_mean": 4.9,  "accel_std": 0.90, "accel_min": 3.2,  "accel_max": 8.0,
            "drop_ratio_mean": 0.92, "drop_ratio_std": 0.08,
            "tilt_mean": 46.0,  "tilt_std": 18.0,  "tilt_min": 8.0,   "tilt_max": 90.0,
        },
    }

    for label in CLASS_LABELS:
        spec = class_specs[label]
        speeds = np.clip(
            rng.normal(spec["speed_mean"], spec["speed_std"], SAMPLES_PER_CLASS),
            spec["speed_min"],
            spec["speed_max"],
        )
        accels = np.clip(
            rng.normal(spec["accel_mean"], spec["accel_std"], SAMPLES_PER_CLASS),
            spec["accel_min"],
            spec["accel_max"],
        )
        drop_ratios = np.clip(
            rng.normal(spec["drop_ratio_mean"], spec["drop_ratio_std"], SAMPLES_PER_CLASS),
            0.2,
            1.0,
        )
        speed_drops = np.clip(speeds * drop_ratios, 5.0, speeds)
        tilts = np.clip(
            rng.normal(spec["tilt_mean"], spec["tilt_std"], SAMPLES_PER_CLASS),
            spec["tilt_min"],
            spec["tilt_max"],
        )

        for s, a, d, t in zip(speeds, accels, speed_drops, tilts):
            rows.append({
                "speedBeforeKmh": round(float(s), 2),
                "accelMagnitudeG": round(float(a), 2),
                "speedDropKmh": round(float(d), 2),
                "tiltAngleDeg": round(float(t), 2),
                "severity": label,
            })

    df = pd.DataFrame(rows).sample(frac=1.0, random_state=seed).reset_index(drop=True)
    return df


def train_and_export() -> None:
    os.makedirs(os.path.dirname(DATASET_PATH), exist_ok=True)
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)

    # 1. Generate and save synthetic demonstration dataset
    df = generate_synthetic_dataset(RANDOM_SEED)
    df.to_csv(DATASET_PATH, index=False)
    print(f"Saved synthetic demonstration dataset: {DATASET_PATH} ({len(df)} samples)")

    X = df[FEATURE_NAMES].values
    y = df["severity"].values

    # 2. Stratified 80/20 Train/Test split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=RANDOM_SEED, stratify=y
    )

    # 3. Feature standardization (mean = 0, std = 1)
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    # 4. Train Multinomial Logistic Regression classifier
    model = LogisticRegression(
        max_iter=1000,
        random_state=RANDOM_SEED,
        C=1.0,
    )
    model.fit(X_train_scaled, y_train)

    # 5. Evaluate model on held-out test set
    y_pred = model.predict(X_test_scaled)
    test_accuracy = float(accuracy_score(y_test, y_pred))

    # Align confusion matrix & report order with CLASS_LABELS
    classes_in_model = list(model.classes_)
    cm = confusion_matrix(y_test, y_pred, labels=classes_in_model).tolist()
    report = classification_report(
        y_test, y_pred, labels=classes_in_model, output_dict=True
    )

    # 5-fold cross-validation across training set
    cv_scores = cross_val_score(
        LogisticRegression(max_iter=1000, random_state=RANDOM_SEED, C=1.0),
        X_train_scaled,
        y_train,
        cv=5,
    )

    print(f"\nModel: Multinomial Logistic Regression (Synthetic Demo Model)")
    print(f"Test Accuracy      : {test_accuracy * 100:.2f}%")
    print(f"5-Fold CV Accuracy : {cv_scores.mean() * 100:.2f}% (+/- {cv_scores.std() * 100:.2f}%)")
    print("\nClassification Report (Test Set):")
    print(classification_report(y_test, y_pred, labels=classes_in_model))
    print(f"Confusion Matrix (rows=actual, cols=predicted, labels={classes_in_model}):")
    print(cm)

    # 6. Export exact learned parameters for zero-dependency Node.js inference
    artifact = {
        "modelName": "ResQnow AI Accident Severity Classification Agent",
        "modelType": "demonstration_model",
        "algorithm": "Multinomial Logistic Regression (Softmax) with StandardScaler",
        "library": "scikit-learn",
        "version": "1.0.0",
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "type": "synthetic",
            "isRealAccidentData": False,
            "file": "dataset/synthetic_accident_dataset.csv",
            "totalSamples": int(len(df)),
            "samplesPerClass": SAMPLES_PER_CLASS,
            "trainSamples": int(len(X_train)),
            "testSamples": int(len(X_test)),
            "note": (
                "SYNTHETIC DEMONSTRATION DATASET generated for academic VTU project "
                "demonstration only. Not derived from real-world road accident records."
            ),
        },
        "disclaimer": (
            "Advisory demonstration model only. Predictions support emergency dispatch "
            "prioritization and must NOT independently make medical decisions."
        ),
        "featureNames": FEATURE_NAMES,
        "classes": classes_in_model,
        "scaler": {
            "mean": [round(float(v), 6) for v in scaler.mean_],
            "scale": [round(float(v), 6) for v in scaler.scale_],
        },
        "coefficients": [
            [round(float(w), 6) for w in row] for row in model.coef_
        ],
        "intercept": [round(float(b), 6) for b in model.intercept_],
        "metrics": {
            "testAccuracy": round(test_accuracy, 4),
            "cvMeanAccuracy": round(float(cv_scores.mean()), 4),
            "cvStdAccuracy": round(float(cv_scores.std()), 4),
            "confusionMatrixLabels": classes_in_model,
            "confusionMatrix": cm,
            "perClass": {
                label: {
                    "precision": round(float(report[label]["precision"]), 4),
                    "recall": round(float(report[label]["recall"]), 4),
                    "f1": round(float(report[label]["f1-score"]), 4),
                }
                for label in classes_in_model
            },
        },
    }

    with open(MODEL_PATH, "w", encoding="utf-8") as f:
        json.dump(artifact, f, indent=2)

    print(f"\nExported trained model artifact to: {MODEL_PATH}")


if __name__ == "__main__":
    train_and_export()
