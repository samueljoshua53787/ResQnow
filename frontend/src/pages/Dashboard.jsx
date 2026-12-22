import React, { useState, useEffect } from 'react';
import styles from './Dashboard.module.css';
import { useDrivingSession } from '../context/DrivingSessionContext';
import { useSocket } from '../context/SocketContext';
import { MapView } from '../components/MapView';
import { TelemetryStrip } from '../components/TelemetryStrip';
import { Button } from '../components/Button';
import { AlarmOverlay } from '../components/AlarmOverlay';
import { AlertBanner } from '../components/AlertBanner';
import { SeverityCard } from '../components/SeverityCard';
import {
  Car,
  Navigation,
  Square,
  Siren,
  ShieldCheck,
  ShieldAlert,
  Sliders,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { SensorTestPanel } from '../components/SensorTestPanel';

export const Dashboard = () => {
  const { socket } = useSocket();
  const {
    isDriving,
    startDriving,
    stopDriving,
    geo,
    accel,
    gyro,
    alarmActive,
    alarmMuted,
    alarmCycle,
    cycleSecondsRemaining,
    totalSecondsRemaining,
    emergencyEscalated,
    emergencyStatusMessage,
    severityAssessment,
    runSeverityPreview,
    triggerCrashAlarm,
    muteAlarmSiren,
    dismissAlarm,
    executeEscalation
  } = useDrivingSession();

  const [showSimPanel, setShowSimPanel] = useState(true);
  const [incomingAmbulance, setIncomingAmbulance] = useState(null);
  const [rescueStatusMessage, setRescueStatusMessage] = useState(null);
  const [hospitalReadyMessage, setHospitalReadyMessage] = useState(null);

  // Real-time Socket Event Listeners for Live Multi-Role Coordination
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_role', { role: 'user', userId: 101 });

    // 1. Ambulance Accepted Mission & Is Coming to Victim
    const handleAmbulanceAccepted = (data) => {
      console.log('🚨 Ambulance en route received on driver dashboard:', data);
      setIncomingAmbulance({
        id: data.ambulanceId || 102,
        driverName: data.driverName || 'Paramedic Dave',
        vehicleNo: data.vehicleNo || 'KA-04-AMB-108',
        etaMins: data.etaMins || 4,
        location: data.location || { lat: 12.9650, lng: 77.6000 }
      });
      setRescueStatusMessage(
        `🚨 🚑 RESCUE EN ROUTE! Ambulance ${data.vehicleNo || 'KA-04-AMB-108'} (${data.driverName || 'Paramedic Unit'}) accepted your emergency! Arriving in ~${data.etaMins || 4} mins.`
      );
    };

    socket.on('ambulance_en_route_to_victim', handleAmbulanceAccepted);
    socket.on('incident_accepted', handleAmbulanceAccepted);

    // 2. Ambulance Live GPS Stream as it Drives Towards Victim
    socket.on('ambulance_live_tracking', (data) => {
      setIncomingAmbulance((prev) => ({
        id: data.ambulanceId || prev?.id || 102,
        driverName: data.driverName || prev?.driverName || 'Paramedic Dave',
        vehicleNo: data.vehicleNo || prev?.vehicleNo || 'KA-04-AMB-108',
        etaMins: data.etaMins || prev?.etaMins || 3,
        location: data.location
      }));
    });

    // 3. Hospital ER Bay Prepared Bed Confirmation
    socket.on('hospital_bed_ready', (data) => {
      setHospitalReadyMessage(
        `🏥 HOSPITAL ER BAY PREPARED: ${data.hospitalName || 'Trauma Center'} has readied ${data.bayAssigned || 'Trauma Bay 1'} with surgical team on standby!`
      );
    });

    // 4. Patient Admitted to Hospital Confirmation
    socket.on('patient_admitted_to_hospital', (data) => {
      setHospitalReadyMessage(
        `✅ HOSPITAL ADMISSION CONFIRMED: Successfully admitted to ${data.hospitalName || 'the ER Trauma Bay'}!`
      );
    });

    return () => {
      socket.off('ambulance_en_route_to_victim', handleAmbulanceAccepted);
      socket.off('incident_accepted', handleAmbulanceAccepted);
      socket.off('ambulance_live_tracking');
      socket.off('hospital_bed_ready');
      socket.off('patient_admitted_to_hospital');
    };
  }, [socket]);

  // Realistic Crash Impact Simulation (e.g. at 70 km/h)
  const handleSimulateCrashTrigger = (targetSpeed = 70) => {
    if (!isDriving) startDriving();

    // Stage 1: Vehicle cruising at simulated speed (70 km/h)
    geo.setCruiseSpeed(targetSpeed);

    // Stage 2: After 800ms, massive deceleration spike & abrupt standstill
    setTimeout(() => {
      accel.setSimulatedAccel(18.5, 12.0, 24.2, 3.8); // 3.8g impact spike
      gyro.setSimulatedGyro(gyro.gyro.alpha, 12, 28);
      geo.setCruiseSpeed(0);

      triggerCrashAlarm({
        speedBefore: targetSpeed,
        impactMagnitude: 3.8,
        location: geo.location
      });
    }, 800);
  };

  // Rollover Simulation
  const handleSimulateRollover = () => {
    if (!isDriving) startDriving();
    gyro.setSimulatedGyro(gyro.gyro.alpha, -8, 65);
    accel.setSimulatedAccel(8.2, 14.1, 16.5, 2.7);
  };

  // Direct 15s Countdown Alarm Test
  const handleManualAlarmTrigger = () => {
    if (!isDriving) startDriving();
    triggerCrashAlarm({
      speedBefore: geo.speedKmh > 0 ? geo.speedKmh : 70,
      impactMagnitude: 3.8,
      location: geo.location
    });
  };

  // Direct One-Tap Instant SOS Panic Trigger
  const handleInstantSOS = () => {
    if (!isDriving) startDriving();
    executeEscalation({
      speedBefore: geo.speedKmh > 0 ? geo.speedKmh : 70,
      impactMagnitude: 3.8,
      location: geo.location
    });
  };

  return (
    <div className={styles.dashboardContainer}>
      {/* Top Telemetry Header & Status */}
      <div className={styles.statusHeader}>
        <div>
          <h1 className={styles.title}>Vehicle Safety & Crash Telemetry Console</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            Multi-sensor road monitoring, automated 3-factor crash algorithm & instant emergency network dispatch
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          {isDriving ? (
            <div className={styles.activeSessionBadge}>
              <Navigation size={14} className="animate-spin" />
              LIVE TELEMETRY MONITORING ACTIVE
            </div>
          ) : (
            <div
              className={styles.activeSessionBadge}
              style={{
                background: 'rgba(255,255,255,0.08)',
                color: 'var(--text-secondary)',
                borderColor: 'var(--border-color)'
              }}
            >
              <ShieldCheck size={14} />
              SYSTEM STANDBY
            </div>
          )}

          <Button
            variant="secondary"
            size="small"
            onClick={() => setShowSimPanel(!showSimPanel)}
          >
            <Sliders size={14} /> {showSimPanel ? 'Hide Sensor Panel' : 'Sensor Simulator'}
          </Button>
        </div>
      </div>

      {/* Victim Emergency Medical ID Profile Card */}
      <div className={styles.medicalIdCard}>
        <div className={styles.medicalIdLeft}>
          <div className={styles.bloodGroupTag} title="Emergency Blood Group">
            O+
          </div>
          <div className={styles.medicalIdDetails}>
            <div className={styles.medicalIdTitle}>
              Emergency Medical ID Profile & ICE Card
            </div>
            <div className={styles.medicalIdMeta}>
              <span>Allergies: <strong>Penicillin, NSAIDs</strong></span>
              <span>Primary ICE Contact: <strong>Dr. Sharma (+91 98765 43210)</strong></span>
              <span>Ambulance Network: <strong>108 Emergency Grid Live</strong></span>
            </div>
          </div>
        </div>
        <div className={styles.iceBadge}>
          <CheckCircle2 size={14} /> Local Emergency Cache Ready
        </div>
      </div>

      {/* Live Responder Incoming Banner (When Ambulance Accepts) */}
      {rescueStatusMessage && (
        <AlertBanner
          type="info"
          message={rescueStatusMessage}
          actionButton={
            incomingAmbulance && (
              <span style={{ color: '#00E676', fontWeight: '800', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={14} /> ETA: ~{incomingAmbulance.etaMins} mins
              </span>
            )
          }
        />
      )}

      {/* Hospital ER Bay Readiness Banner */}
      {hospitalReadyMessage && (
        <AlertBanner
          type="success"
          message={hospitalReadyMessage}
        />
      )}

      {/* Emergency Dispatched Status */}
      {emergencyStatusMessage && !rescueStatusMessage && (
        <AlertBanner
          type={emergencyEscalated ? "danger" : "success"}
          message={emergencyStatusMessage}
        />
      )}

      {emergencyEscalated && !rescueStatusMessage && (
        <div style={{ margin: '16px 0', padding: '16px 20px', backgroundColor: 'rgba(255, 61, 0, 0.12)', border: '1px solid #FF3D00', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#FF3D00', fontWeight: 'bold' }}>
            <ShieldAlert size={24} />
            <span>CRASH INCIDENT BROADCASTED TO 108 AMBULANCE DISPATCH & CONTACTS</span>
          </div>
          <p style={{ marginTop: '6px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Victim GPS coordinates, crash speed at impact, and medical ID broadcast to nearest emergency responders.
          </p>
        </div>
      )}

      {/* Live Leaflet Map showing Victim & Incoming Ambulance Live Position */}
      <div className={styles.mapWrapper}>
        <MapView
          userLocation={geo.location}
          ambulances={incomingAmbulance ? [incomingAmbulance] : []}
          height="400px"
        />
      </div>

      {/* Telemetry Strip + AI Accident Severity Classification Result */}
      <TelemetryStrip
        isDriving={isDriving}
        speedKmh={geo.speedKmh}
        topSpeedKmh={geo.topSpeedKmh}
        accel={accel.accel}
        peakG={accel.peakG}
        gyro={gyro.gyro}
        impactDetected={alarmActive}
        hasGpsLock={geo.hasGpsLock}
      />

      {/* AI Accident Severity Classification Card (shown after crash detection or AI test scenario) */}
      <SeverityCard assessment={severityAssessment} />

      {/* Primary User Actions */}
      <div className={styles.actionSection}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {!isDriving ? (
            <Button
              variant="primary"
              size="large"
              className={styles.drivingBtn}
              onClick={startDriving}
            >
              <Car size={24} /> START DRIVING SESSION
            </Button>
          ) : (
            <Button
              variant="danger"
              size="large"
              className={styles.stopBtn}
              onClick={stopDriving}
            >
              <Square size={24} /> END DRIVING SESSION
            </Button>
          )}

          <Button variant="danger" size="large" onClick={handleInstantSOS}>
            <Siren size={22} /> SOS EMERGENCY
          </Button>
        </div>
      </div>

      {/* Interactive Sensor Simulator Panel */}
      {showSimPanel && (
        <SensorTestPanel
          isDriving={isDriving}
          currentSpeed={geo.speedKmh}
          hasHardwareSensor={accel.hasHardwareSensor}
          onStartDriving={startDriving}
          onStopDriving={stopDriving}
          onSetCruiseSpeed={(speed) => geo.setCruiseSpeed(speed)}
          onSimulateCrashTrigger={() => handleSimulateCrashTrigger(70)}
          onSimulateRollover={handleSimulateRollover}
          onManualAlarmTrigger={handleManualAlarmTrigger}
          onTestAiScenario={runSeverityPreview}
        />
      )}

      {/* Full-Screen Crash Emergency Alarm Modal (3 Alarm Phases over 15s) */}
      <AlarmOverlay
        isOpen={alarmActive}
        cycle={alarmCycle}
        cycleSeconds={cycleSecondsRemaining}
        totalSeconds={totalSecondsRemaining}
        isMuted={alarmMuted}
        severityAssessment={severityAssessment}
        onImOkay={dismissAlarm}
        onToggleMute={muteAlarmSiren}
        onTriggerSOS={() => executeEscalation({ speedBefore: geo.speedKmh || 70, impactMagnitude: 3.8, location: geo.location })}
      />
    </div>
  );
};
