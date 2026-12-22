# AI_MODULE_README — AI Accident Severity Classification Agent

This guide explains the **single AI component** inside ResQnow in simple, examiner-friendly language.

---

## What Does the AI Agent Do?

Right after the existing crash detection rule (`frontend/src/utils/crashDetection.js`) detects a possible road accident, the **AI Accident Severity Classification Agent** examines the vehicle telemetry and classifies the accident into one of three categories:

- **Minor** (Advisory Dispatch Priority: `LOW`)
- **Moderate** (Advisory Dispatch Priority: `MEDIUM`)
- **Severe** (Advisory Dispatch Priority: `HIGH`)

It also returns:
1. **Confidence score (%)** — how confident the model is in its prediction.
2. **Class probabilities** — probability distribution across Minor, Moderate, and Severe.
3. **Short explanation** — a plain-English sentence naming the telemetry values that influenced the result.
4. **Safety disclaimer** — stating that it is an advisory demonstration model and does **not** make independent medical decisions.

---

## Files Inside `backend/ai/`

| File | Purpose |
| --- | --- |
| `dataset/synthetic_accident_dataset.csv` | **Synthetic demonstration dataset** (600 samples: 200 Minor, 200 Moderate, 200 Severe). |
| `train_model.py` | Python script using `scikit-learn` to train, evaluate, and export the ML model. |
| `model/severity_model.json` | Exported trained model parameters (scaler mean/std, weights, intercept, metrics). |
| `severityClassifier.js` | Node.js inference engine that runs predictions in `< 1 ms` with a safe rule-based fallback. |
| `index.js` | Clean entry point exporting `classifyAccidentSeverity`, `ruleBasedFallback`, and `getModelInfo`. |

Frontend integration:
- `frontend/src/services/aiService.js` — calls `/api/ai/classify-severity` (with safe client-side fallback if offline).
- `frontend/src/components/SeverityCard.jsx` — displays the classification, confidence score, probability bars, and explanation.

---

## The 4 Input Features Used

All features come directly from ResQnow's existing vehicle telemetry:

1. **`speedBeforeKmh`** — vehicle speed right before impact (km/h).
2. **`accelMagnitudeG`** — peak 3D acceleration force measured during impact (`g`).
3. **`speedDropKmh`** — sudden drop in velocity during braking/impact (km/h).
4. **`tiltAngleDeg`** — maximum vehicle pitch or roll angle from the gyroscope (degrees).

---

## Machine Learning Algorithm (Simple Explanation)

- **Model:** Multinomial Logistic Regression (also called Softmax Regression) with `StandardScaler`.
- **Why Logistic Regression?**
  - Simple, transparent, fast, and easy to explain mathematically in a viva.
  - Naturally outputs calibrated **probabilities** for all 3 classes (so we get a genuine confidence score).
  - Weights can be exported cleanly to JSON and executed directly in Node.js with zero extra npm dependencies.

**How each prediction is calculated in `severityClassifier.js`:**
1. **Standardize:** `x_scaled = (x - mean) / scale`
2. **Score each class:** `z_k = (w_k · x_scaled) + b_k`
3. **Convert scores to probabilities:** `softmax(z)`
4. **Pick highest probability** as the predicted severity (`Minor`, `Moderate`, or `Severe`) and convert to percentage confidence.

---

## Dataset Honesty & Evaluation Results

> **NOT real accident data:** `synthetic_accident_dataset.csv` is a **synthetic demonstration dataset** created in `train_model.py` using realistic overlapping Gaussian distributions with fixed random seed `42`.

- **Total samples:** 600 (200 per class)
- **Train / Test split:** 480 train / 120 test (stratified 80/20)
- **Test Accuracy:** `95.00%` (114 / 120 correct)
- **5-Fold Cross-Validation Accuracy:** `96.04% (± 2.02%)`
- **Confusion Matrix (`[Minor, Moderate, Severe]`):**

| Actual \ Predicted | Minor | Moderate | Severe |
| --- | --- | --- | --- |
| **Minor** | 39 | 1 | 0 |
| **Moderate** | 2 | 37 | 1 |
| **Severe** | 0 | 2 | 38 |

Notice that **no Minor accident was misclassified as Severe**, and **no Severe accident was misclassified as Minor**.

---

## Safe Fallback Design

An emergency response system must **never** fail just because an AI model is unavailable.

1. If `backend/ai/model/severity_model.json` is missing or unreadable, `severityClassifier.js` automatically runs **`ruleBasedFallback()`** and sets `isFallback: true`.
2. If the frontend cannot reach `/api/ai/classify-severity`, `aiService.js` automatically runs **`localFallbackClassify()`**.
3. The UI clearly displays **"Safe Rule Fallback"** whenever fallback mode is active.

---

## API Endpoints

- `GET /api/ai/model-info` — returns algorithm name, dataset metadata, disclaimer, and accuracy metrics.
- `POST /api/ai/classify-severity` — accepts `{ speedBefore, impactMagnitude, speedDropKmh, tiltAngleDeg }` and returns the classification JSON.

---

## Retraining the Model

```bash
python backend/ai/train_model.py
```

This regenerates `dataset/synthetic_accident_dataset.csv`, retrains the model, prints fresh metrics, and updates `model/severity_model.json`.
