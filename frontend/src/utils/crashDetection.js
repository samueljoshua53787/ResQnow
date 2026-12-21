/**
 * ResQnow Crash Detection Utility
 * Evaluates real-time sensor telemetry stream against automotive multi-factor crash criteria:
 * 1. Pre-impact sustained velocity: Minimum speed before event (≥ 45 km/h)
 * 2. Rapid G-Force impact deceleration vector: Acceleration spike (≥ 2.5g)
 * 3. Post-impact arrest: Vehicle velocity suddenly drops to standstill (≤ 15 km/h)
 */
export const evaluateCrashCondition = ({
  currentSpeedKmh = 0,
  previousSpeedKmh = 0,
  accelMagnitudeG = 1.0,
  speedHistory = [], // array of { speed, timestamp }
  thresholds = {
    minSpeedKmh: 45.0,
    minAccelSpikeG: 2.5,
    maxFinalSpeedKmh: 18.0,
    timeWindowMs: 2500
  }
}) => {
  // Find highest speed in the recent evaluation window
  const windowThresholdTime = Date.now() - (thresholds.timeWindowMs || 2500);
  const recentSpeeds = speedHistory
    .filter(s => s.timestamp >= windowThresholdTime)
    .map(s => s.speed || 0);

  const recentMaxSpeed = Math.max(
    currentSpeedKmh,
    previousSpeedKmh,
    ...recentSpeeds,
    0
  );

  const hadHighSpeed = recentMaxSpeed >= thresholds.minSpeedKmh;
  const hasAccelSpike = accelMagnitudeG >= thresholds.minAccelSpikeG;
  
  // Deceleration criteria: speed dropped dramatically (≥ 35 km/h drop) and is now near standstill
  const speedDrop = recentMaxSpeed - currentSpeedKmh;
  const hasSharpDeceleration = currentSpeedKmh <= thresholds.maxFinalSpeedKmh && speedDrop >= 35.0;

  const isCrashDetected = hadHighSpeed && hasAccelSpike && hasSharpDeceleration;

  return {
    isCrashDetected,
    hadHighSpeed,
    hasAccelSpike,
    hasSharpDeceleration,
    recentMaxSpeed,
    speedDrop,
    impactMagnitude: parseFloat(accelMagnitudeG.toFixed(2))
  };
};

/**
 * Calculate resultant 3D acceleration magnitude from sensor payload (x, y, z in m/s²)
 * Converted to standard earth gravity g-force (1g ≈ 9.80665 m/s²)
 */
export const calculateAccelMagnitudeG = (x = 0, y = 0, z = 0) => {
  const magMs2 = Math.sqrt(x * x + y * y + z * z);
  return magMs2 / 9.80665;
};
