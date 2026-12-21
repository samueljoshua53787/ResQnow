import React from 'react';
import styles from './TelemetryStrip.module.css';
import { Gauge, Activity, Compass, ShieldAlert, Satellite, Zap } from 'lucide-react';

const getCardinal = (angle = 0) => {
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(((angle % 360) / 45)) % 8;
  return directions[index];
};

export const SpeedCard = ({ speedKmh = 0, topSpeedKmh = 0, hasGpsLock = false }) => {
  // Gauge fill percentage up to 140 km/h
  const fillPct = Math.min(100, Math.round((speedKmh / 140) * 100));

  return (
    <div className={styles.telemetryCard}>
      <div className={styles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Gauge className={styles.icon} size={18} />
          <span>VELOCITY HUD</span>
        </div>
        <span className={`${styles.statusDot} ${hasGpsLock ? styles.online : styles.standby}`}>
          <Satellite size={11} /> {hasGpsLock ? 'GPS SATELLITE 3D LOCK' : 'CELL TOWER GEOLOC'}
        </span>
      </div>

      <div className={styles.valueRow}>
        <div className={styles.mainValue}>
          {speedKmh} <span className={styles.unit}>km/h</span>
        </div>
        <div className={styles.peakBadge}>
          Top: <strong>{topSpeedKmh}</strong> km/h
        </div>
      </div>

      {/* Speedometer Bar Visualizer */}
      <div className={styles.barTrack}>
        <div
          className={styles.barFill}
          style={{
            width: `${fillPct}%`,
            backgroundColor: speedKmh > 80 ? '#FF1744' : (speedKmh > 50 ? '#FF6B00' : '#00E676')
          }}
        />
      </div>

      <div className={styles.subDetails}>
        <span className={styles.axisBadge}>Fused Telemetry</span>
        <span className={styles.axisBadge}>Threshold: ≥ 45 km/h</span>
      </div>
    </div>
  );
};

export const AccelerometerCard = ({ accel = { x: 0, y: 0, z: 9.81, magG: 1.0 }, peakG = 1.0 }) => {
  // G-Ball vector crosshair coordinates (-1.5g to +1.5g mapped to -20px to +20px)
  const dotX = Math.min(22, Math.max(-22, ((accel.x || 0) / 9.81) * 22));
  const dotY = Math.min(22, Math.max(-22, -((accel.y || 0) / 9.81) * 22));

  const isDanger = accel.magG >= 2.5;
  const isElevated = accel.magG >= 1.4 && !isDanger;

  return (
    <div className={styles.telemetryCard}>
      <div className={styles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Activity className={styles.icon} size={18} />
          <span>3D ACCELERATION</span>
        </div>
        <span className={styles.peakBadge}>
          Peak: <strong>{peakG.toFixed(2)}</strong>g
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div className={styles.mainValue} style={{ color: isDanger ? '#FF1744' : (isElevated ? '#FFD600' : '#FFFFFF') }}>
          {accel.magG.toFixed(2)} <span className={styles.unit}>g</span>
        </div>

        {/* 2D G-Force Vector Ball Radar */}
        <div className={styles.gBallRadar} title="Live 2D G-Ball Lateral/Longitudinal Vector">
          <div className={styles.radarCrosshairH} />
          <div className={styles.radarCrosshairV} />
          <div
            className={styles.radarDot}
            style={{
              transform: `translate(${dotX}px, ${dotY}px)`,
              backgroundColor: isDanger ? '#FF1744' : (isElevated ? '#FFD600' : '#00E676')
            }}
          />
        </div>
      </div>

      <div className={styles.subDetails}>
        <span className={styles.axisBadge}>X: {accel.x > 0 ? `+${accel.x}` : accel.x}</span>
        <span className={styles.axisBadge}>Y: {accel.y > 0 ? `+${accel.y}` : accel.y}</span>
        <span className={styles.axisBadge}>Z: {accel.z}</span>
      </div>
    </div>
  );
};

export const GyroscopeCard = ({ gyro = { alpha: 0, beta: 0, gamma: 0 } }) => {
  const cardinal = getCardinal(gyro.alpha);

  return (
    <div className={styles.telemetryCard}>
      <div className={styles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Compass className={styles.icon} size={18} />
          <span>ORIENTATION & GYRO</span>
        </div>
        <span className={styles.axisBadge}>
          Heading: <strong>{cardinal}</strong> ({gyro.alpha}°)
        </span>
      </div>

      <div className={styles.mainValue}>
        {gyro.alpha}° <span className={styles.unit}>Heading</span>
      </div>

      <div className={styles.subDetails}>
        <span className={styles.axisBadge} title="Pitch (Nose tilt forward/backward)">
          Pitch β: <strong>{gyro.beta > 0 ? `+${gyro.beta}` : gyro.beta}°</strong>
        </span>
        <span className={styles.axisBadge} title="Roll (Vehicle lean left/right)">
          Roll γ: <strong>{gyro.gamma > 0 ? `+${gyro.gamma}` : gyro.gamma}°</strong>
        </span>
      </div>
    </div>
  );
};

export const ImpactCard = ({ isDriving, impactDetected, accelMagG = 1.0, speedKmh = 0 }) => {
  const getStatus = () => {
    if (impactDetected) return { label: 'CRASH IMPACT DETECTED', style: styles.impactDetected };
    if (isDriving) return { label: 'RADAR ARMED & ACTIVE', style: styles.monitoring };
    return { label: 'SYSTEM STANDBY', style: styles.normal };
  };

  const status = getStatus();

  return (
    <div className={styles.telemetryCard}>
      <div className={styles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ShieldAlert className={styles.icon} size={18} />
          <span>CRASH SHIELD ALGORITHM</span>
        </div>
      </div>

      <div>
        <span className={`${styles.impactBadge} ${status.style}`}>
          {status.label}
        </span>
      </div>

      {/* Tri-Factor Verification Matrix */}
      <div className={styles.verificationRow}>
        <span className={`${styles.checkTag} ${speedKmh >= 45 ? styles.checkActive : ''}`}>
          {speedKmh >= 45 ? '✓' : '○'} Speed ≥45
        </span>
        <span className={`${styles.checkTag} ${accelMagG >= 2.5 ? styles.checkActive : ''}`}>
          {accelMagG >= 2.5 ? '✓' : '○'} Impact ≥2.5g
        </span>
        <span className={`${styles.checkTag} ${speedKmh <= 18 ? styles.checkActive : ''}`}>
          {speedKmh <= 18 ? '✓' : '○'} Arrest &lt;18
        </span>
      </div>
    </div>
  );
};

export const TelemetryStrip = ({ isDriving, speedKmh, topSpeedKmh, accel, peakG, gyro, impactDetected, hasGpsLock }) => (
  <div className={styles.stripGrid}>
    <SpeedCard speedKmh={speedKmh} topSpeedKmh={topSpeedKmh} hasGpsLock={hasGpsLock} />
    <AccelerometerCard accel={accel} peakG={peakG} />
    <GyroscopeCard gyro={gyro} />
    <ImpactCard isDriving={isDriving} impactDetected={impactDetected} accelMagG={accel?.magG} speedKmh={speedKmh} />
  </div>
);
