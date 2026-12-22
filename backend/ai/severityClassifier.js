/**
 * ResQnow — AI Accident Severity Classification Agent
 * ===================================================
 * Single AI module responsible for classifying a detected road accident into:
 *   - Minor
 *   - Moderate
 *   - Severe
 *
 * How it works:
 *   1. Loads trained Multinomial Logistic Regression (Softmax) parameters
 *      exported from scikit-learn (`./model/severity_model.json`).
 *   2. Standardizes the 4 telemetry features using the exact training mean/std.
 *   3. Computes class probabilities using Softmax.
 *   4. Returns the predicted severity, confidence score (%), a plain-English
 *      explanation, and an advisory dispatch priority level.
 *   5. If the ML model file is unavailable or inputs fail, automatically uses
 *      a safe deterministic rule-based fallback (`ruleBasedFallback`).
 *
 * SAFETY & HONESTY NOTICE:
 *   - Trained on a SYNTHETIC demonstration dataset (NOT real accident records).
 *   - Advisory tool only: MUST NOT independently make medical decisions.
 */

const fs = require('fs');
const path = require('path');

const MODEL_PATH = path.join(__dirname, 'model', 'severity_model.json');

const PRIORITY_MAP = {
  Minor: 'LOW',
  Moderate: 'MEDIUM',
  Severe: 'HIGH'
};

const DISCLAIMER =
  'Demonstration ML model trained on synthetic data. Advisory dispatch support only — does not make independent medical decisions.';

let cachedModel = null;
let modelLoadError = null;

/**
 * Load the exported scikit-learn JSON model once into memory.
 */
function loadModel() {
  if (cachedModel) return cachedModel;

  try {
    const raw = fs.readFileSync(MODEL_PATH, 'utf-8');
    const parsed = JSON.parse(raw);

    const isValid =
      Array.isArray(parsed.classes) &&
      parsed.classes.length === 3 &&
      Array.isArray(parsed.coefficients) &&
      Array.isArray(parsed.intercept) &&
      parsed.scaler &&
      Array.isArray(parsed.scaler.mean) &&
      Array.isArray(parsed.scaler.scale);

    if (!isValid) {
      throw new Error('Model artifact JSON structure is invalid.');
    }

    cachedModel = parsed;
    modelLoadError = null;
    return cachedModel;
  } catch (err) {
    modelLoadError = err.message;
    cachedModel = null;
    return null;
  }
}

/**
 * Numerically stable Softmax to convert logits into probabilities summing to 1.
 */
function softmax(logits) {
  const maxLogit = Math.max(...logits);
  const expValues = logits.map((val) => Math.exp(val - maxLogit));
  const sumExp = expValues.reduce((acc, v) => acc + v, 0);
  return expValues.map((v) => v / sumExp);
}

/**
 * Sanitize and derive the 4 telemetry features from incoming crash payload.
 */
function extractFeatures(input = {}) {
  const speedBeforeKmh = Math.max(0, Number(input.speedBefore ?? input.speedBeforeKmh ?? 0) || 0);
  const accelMagnitudeG = Math.max(0, Number(input.impactMagnitude ?? input.accelMagnitudeG ?? 1.0) || 0);

  // Use explicit speedDrop when provided; otherwise approximate from pre-impact speed
  // assuming crash arrest brings the vehicle near standstill (0 km/h).
  const speedAfterRaw = input.speedAfter ?? input.currentSpeed;
  const speedDropKmh =
    input.speedDropKmh !== undefined && input.speedDropKmh !== null
      ? Math.max(0, Number(input.speedDropKmh) || 0)
      : speedAfterRaw !== undefined && speedAfterRaw !== null
      ? Math.max(0, speedBeforeKmh - (Number(speedAfterRaw) || 0))
      : speedBeforeKmh;

  // Tilt angle derives from gyroscope pitch (beta) and roll (gamma) if available.
  const gyro = input.sensorSnapshot?.gyro || input.gyro || {};
  const beta = Math.abs(Number(gyro.beta) || 0);
  const gamma = Math.abs(Number(gyro.gamma) || 0);
  const derivedTilt = Math.max(beta, gamma);
  const tiltAngleDeg =
    input.tiltAngleDeg !== undefined && input.tiltAngleDeg !== null
      ? Math.max(0, Math.min(90, Number(input.tiltAngleDeg) || 0))
      : Math.max(0, Math.min(90, derivedTilt));

  return {
    speedBeforeKmh: Number(speedBeforeKmh.toFixed(2)),
    accelMagnitudeG: Number(accelMagnitudeG.toFixed(2)),
    speedDropKmh: Number(speedDropKmh.toFixed(2)),
    tiltAngleDeg: Number(tiltAngleDeg.toFixed(2))
  };
}

/**
 * Generate a clear, short human-readable explanation of the prediction.
 */
function buildExplanation(severity, features, isFallback = false) {
  const reasons = [];

  if (features.speedBeforeKmh >= 70) {
    reasons.push(`high pre-impact speed (${features.speedBeforeKmh} km/h)`);
  } else if (features.speedBeforeKmh >= 45) {
    reasons.push(`moderate speed (${features.speedBeforeKmh} km/h)`);
  } else {
    reasons.push(`lower speed (${features.speedBeforeKmh} km/h)`);
  }

  if (features.accelMagnitudeG >= 4.0) {
    reasons.push(`very strong impact spike (${features.accelMagnitudeG}g)`);
  } else if (features.accelMagnitudeG >= 2.8) {
    reasons.push(`moderate impact spike (${features.accelMagnitudeG}g)`);
  } else {
    reasons.push(`mild acceleration spike (${features.accelMagnitudeG}g)`);
  }

  if (features.speedDropKmh >= 60) {
    reasons.push(`sharp deceleration drop (${features.speedDropKmh} km/h)`);
  } else if (features.speedDropKmh >= 30) {
    reasons.push(`sudden speed drop (${features.speedDropKmh} km/h)`);
  }

  if (features.tiltAngleDeg >= 40) {
    reasons.push(`significant rollover tilt (${features.tiltAngleDeg}°)`);
  }

  const prefix = isFallback
    ? `Fallback rule-based classification (${severity}) based on `
    : `Classified as ${severity} based on `;

  return `${prefix}${reasons.join(', ')}.`;
}

/**
 * Safe deterministic fallback used when the ML artifact is unavailable or fails.
 */
function ruleBasedFallback(input = {}, reason = 'ML model unavailable') {
  const features = extractFeatures(input);

  // Simple transparent score from 0 to 6
  let score = 0;
  if (features.speedBeforeKmh >= 75) score += 2;
  else if (features.speedBeforeKmh >= 45) score += 1;

  if (features.accelMagnitudeG >= 4.2) score += 2;
  else if (features.accelMagnitudeG >= 2.8) score += 1;

  if (features.speedDropKmh >= 60) score += 1;
  if (features.tiltAngleDeg >= 40) score += 1;

  let severity = 'Minor';
  if (score >= 4) severity = 'Severe';
  else if (score >= 2) severity = 'Moderate';

  return {
    severity,
    confidence: 65.0,
    probabilities: {
      Minor: severity === 'Minor' ? 0.65 : 0.175,
      Moderate: severity === 'Moderate' ? 0.65 : 0.175,
      Severe: severity === 'Severe' ? 0.65 : 0.175
    },
    priorityLevel: PRIORITY_MAP[severity],
    explanation: buildExplanation(severity, features, true),
    features,
    modelSource: 'rule_fallback',
    isFallback: true,
    fallbackReason: reason,
    modelType: 'demonstration_model',
    disclaimer: DISCLAIMER,
    classifiedAt: new Date().toISOString()
  };
}

/**
 * Main AI prediction function.
 * Classifies an accident telemetry snapshot into Minor, Moderate, or Severe.
 */
function classifyAccidentSeverity(input = {}) {
  try {
    const model = loadModel();
    if (!model) {
      return ruleBasedFallback(input, modelLoadError || 'Model JSON not found');
    }

    const features = extractFeatures(input);
    const featureVector = [
      features.speedBeforeKmh,
      features.accelMagnitudeG,
      features.speedDropKmh,
      features.tiltAngleDeg
    ];

    // Step 1: Standardize features using training mean and scale
    const scaled = featureVector.map((value, idx) => {
      const mean = model.scaler.mean[idx] ?? 0;
      const scale = model.scaler.scale[idx] || 1;
      return (value - mean) / scale;
    });

    // Step 2: Linear logits z_k = W_k · x_scaled + b_k
    const logits = model.classes.map((_, classIdx) => {
      const weights = model.coefficients[classIdx];
      const bias = model.intercept[classIdx] ?? 0;
      return weights.reduce((sum, w, j) => sum + w * scaled[j], bias);
    });

    // Step 3: Softmax probabilities
    const probs = softmax(logits);
    const probabilities = {};
    let bestIdx = 0;

    model.classes.forEach((label, idx) => {
      probabilities[label] = Number(probs[idx].toFixed(4));
      if (probs[idx] > probs[bestIdx]) {
        bestIdx = idx;
      }
    });

    const severity = model.classes[bestIdx];
    const confidence = Number((probs[bestIdx] * 100).toFixed(1));

    return {
      severity,
      confidence,
      probabilities,
      priorityLevel: PRIORITY_MAP[severity] || 'MEDIUM',
      explanation: buildExplanation(severity, features, false),
      features,
      modelSource: 'ml_model',
      isFallback: false,
      modelType: model.modelType || 'demonstration_model',
      algorithm: model.algorithm,
      datasetType: model.dataset?.type || 'synthetic',
      disclaimer: DISCLAIMER,
      classifiedAt: new Date().toISOString()
    };
  } catch (err) {
    return ruleBasedFallback(input, err.message);
  }
}

/**
 * Returns metadata and evaluation metrics for the AI Severity Classification Agent.
 */
function getModelInfo() {
  const model = loadModel();
  if (!model) {
    return {
      available: false,
      modelSource: 'rule_fallback',
      error: modelLoadError || 'Model JSON not found',
      disclaimer: DISCLAIMER
    };
  }

  return {
    available: true,
    modelSource: 'ml_model',
    modelName: model.modelName,
    modelType: model.modelType,
    algorithm: model.algorithm,
    library: model.library,
    version: model.version,
    trainedAt: model.trainedAt,
    featureNames: model.featureNames,
    classes: model.classes,
    dataset: model.dataset,
    metrics: model.metrics,
    disclaimer: model.disclaimer || DISCLAIMER
  };
}

module.exports = {
  classifyAccidentSeverity,
  ruleBasedFallback,
  getModelInfo
};
