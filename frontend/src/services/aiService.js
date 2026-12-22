/**
 * ResQnow — AI Accident Severity Classification Service (Frontend)
 * Communicates with the backend AI module (`/api/ai/*`).
 * Includes a safe client-side rule fallback so the UI stays reliable even if
 * the backend AI endpoint is temporarily unreachable.
 */
import { fetchApi } from './api';

const DISCLAIMER =
  'Demonstration ML model trained on synthetic data. Advisory dispatch support only — does not make independent medical decisions.';

const PRIORITY_MAP = {
  Minor: 'LOW',
  Moderate: 'MEDIUM',
  Severe: 'HIGH'
};

/**
 * Local fallback classifier used only if the backend AI API cannot be reached.
 */
export const localFallbackClassify = (telemetry = {}) => {
  const speed = Math.max(0, Number(telemetry.speedBefore ?? telemetry.speedBeforeKmh ?? 0) || 0);
  const accelG = Math.max(0, Number(telemetry.impactMagnitude ?? telemetry.accelMagnitudeG ?? 1.0) || 0);
  const drop =
    telemetry.speedDropKmh !== undefined
      ? Math.max(0, Number(telemetry.speedDropKmh) || 0)
      : speed;
  const gyro = telemetry.sensorSnapshot?.gyro || telemetry.gyro || {};
  const tilt =
    telemetry.tiltAngleDeg !== undefined
      ? Math.max(0, Number(telemetry.tiltAngleDeg) || 0)
      : Math.max(Math.abs(Number(gyro.beta) || 0), Math.abs(Number(gyro.gamma) || 0));

  let score = 0;
  if (speed >= 75) score += 2;
  else if (speed >= 45) score += 1;

  if (accelG >= 4.2) score += 2;
  else if (accelG >= 2.8) score += 1;

  if (drop >= 60) score += 1;
  if (tilt >= 40) score += 1;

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
    explanation: `Client-side fallback (${severity}) based on speed (${speed.toFixed(1)} km/h), impact (${accelG.toFixed(1)}g), and deceleration (${drop.toFixed(1)} km/h).`,
    features: {
      speedBeforeKmh: Number(speed.toFixed(2)),
      accelMagnitudeG: Number(accelG.toFixed(2)),
      speedDropKmh: Number(drop.toFixed(2)),
      tiltAngleDeg: Number(tilt.toFixed(2))
    },
    modelSource: 'rule_fallback',
    isFallback: true,
    modelType: 'demonstration_model',
    disclaimer: DISCLAIMER,
    classifiedAt: new Date().toISOString()
  };
};

/**
 * Request AI accident severity classification from the backend.
 * Falls back safely to deterministic rules if the request fails.
 */
export const classifyAccidentSeverity = async (telemetry = {}) => {
  try {
    const res = await fetchApi('/ai/classify-severity', {
      method: 'POST',
      body: JSON.stringify(telemetry)
    });
    if (res?.data?.severity) {
      return res.data;
    }
    return localFallbackClassify(telemetry);
  } catch (err) {
    console.warn('AI severity API unavailable, using safe fallback:', err.message);
    return localFallbackClassify(telemetry);
  }
};

/**
 * Fetch metadata and evaluation metrics for the AI demonstration model.
 */
export const getAiModelInfo = async () => {
  return await fetchApi('/ai/model-info', { method: 'GET' });
};
