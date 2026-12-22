import React from 'react';
import styles from './SensorTestPanel.module.css';
import { Button } from './Button';
import { Sliders, Zap, AlertTriangle, Compass, Activity, Smartphone } from 'lucide-react';

export const SensorTestPanel = ({
  isDriving,
  currentSpeed,
  hasHardwareSensor,
  onStartDriving,
  onStopDriving,
  onSetCruiseSpeed,
  onSimulateCrashTrigger,
  onSimulateRollover,
  onManualAlarmTrigger,
  onTestAiScenario
}) => {
  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.title}>
          <Sliders size={18} color="var(--accent-orange)" />
          <span>PRECISION SENSOR & ACCIDENT SIMULATOR</span>
        </div>
        <div className={styles.hardwareBadge}>
          {hasHardwareSensor ? (
            <span className={styles.hardwareActive}>
              <Smartphone size={13} /> Physical Phone Hardware IMU Active
            </span>
          ) : (
            <span className={styles.hardwareSim}>
              <Activity size={13} /> High-Fidelity Physics Engine Active
            </span>
          )}
        </div>
      </div>

      <div className={styles.contentGrid}>
        {/* Driving Speed Control Sector */}
        <div className={styles.section}>
          <div className={styles.sectionLabel}>
            Velocity & Road Cruise Controller ({currentSpeed} km/h)
          </div>
          <div className={styles.btnRow}>
            <Button
              variant={currentSpeed === 0 ? "secondary" : "secondary"}
              size="small"
              onClick={() => onSetCruiseSpeed(0)}
              disabled={currentSpeed === 0}
            >
              Standstill (0 km/h)
            </Button>
            <Button
              variant={currentSpeed === 45 ? "primary" : "secondary"}
              size="small"
              onClick={() => {
                if (!isDriving && onStartDriving) onStartDriving();
                onSetCruiseSpeed(45);
              }}
            >
              City Cruise (45 km/h)
            </Button>
            <Button
              variant={currentSpeed === 70 ? "primary" : "secondary"}
              size="small"
              onClick={() => {
                if (!isDriving && onStartDriving) onStartDriving();
                onSetCruiseSpeed(70);
              }}
            >
              Cruising (70 km/h)
            </Button>
            <Button
              variant={currentSpeed === 105 ? "primary" : "secondary"}
              size="small"
              onClick={() => {
                if (!isDriving && onStartDriving) onStartDriving();
                onSetCruiseSpeed(105);
              }}
            >
              Express (105 km/h)
            </Button>
          </div>
        </div>

        {/* Accident Testing Sector */}
        <div className={styles.section}>
          <div className={styles.sectionLabel}>
            Crash Impact & Rollover Simulation
          </div>
          <div className={styles.btnRow}>
            <Button
              variant="danger"
              size="small"
              onClick={() => onSimulateCrashTrigger(70)}
              title="Simulates 70 km/h crash with 3.8g impact and instant vehicle stop"
            >
              <Zap size={16} /> Trigger 70 km/h Crash Impact (3.8g)
            </Button>

            <Button
              variant="secondary"
              size="small"
              onClick={onSimulateRollover}
              title="Simulates 65-degree lateral rollover tilt"
            >
              <Compass size={16} /> Simulate Rollover Tilt (65°)
            </Button>

            <Button
              variant="secondary"
              size="small"
              onClick={onManualAlarmTrigger}
              title="Opens emergency alarm countdown directly"
            >
              <AlertTriangle size={16} /> Test 15s Alarm Countdown
            </Button>
          </div>
        </div>
      </div>

      {onTestAiScenario && (
        <div className={styles.section} style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <div className={styles.sectionLabel}>
            AI Severity Agent — Test Scenarios (Synthetic Demo Model)
          </div>
          <div className={styles.btnRow}>
            <Button
              variant="secondary"
              size="small"
              onClick={() => onTestAiScenario({ speedBefore: 35, impactMagnitude: 2.1, speedDropKmh: 20, tiltAngleDeg: 6 })}
            >
              Test Minor (35 km/h · 2.1g)
            </Button>
            <Button
              variant="secondary"
              size="small"
              onClick={() => onTestAiScenario({ speedBefore: 60, impactMagnitude: 3.3, speedDropKmh: 46, tiltAngleDeg: 22 })}
            >
              Test Moderate (60 km/h · 3.3g)
            </Button>
            <Button
              variant="danger"
              size="small"
              onClick={() => onTestAiScenario({ speedBefore: 95, impactMagnitude: 5.2, speedDropKmh: 88, tiltAngleDeg: 48 })}
            >
              Test Severe (95 km/h · 5.2g)
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
