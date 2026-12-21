import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useGeolocation } from '../hooks/useGeolocation';
import { useAccelerometer } from '../hooks/useAccelerometer';
import { useGyroscope } from '../hooks/useGyroscope';
import { evaluateCrashCondition } from '../utils/crashDetection';
import { sendTelemetryBatch, triggerEmergencyIncident } from '../services/incidentService';
import { alarmSynth } from '../utils/audioAlarm';
import { useSocket } from './SocketContext';

const DrivingSessionContext = createContext();

export const DrivingSessionProvider = ({ children }) => {
  const { socket } = useSocket();
  const [isDriving, setIsDriving] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  
  // Alarm & Emergency Status State
  const [alarmActive, setAlarmActive] = useState(false);
  const [alarmMuted, setAlarmMuted] = useState(false);
  const [alarmCycle, setAlarmCycle] = useState(1);
  const [cycleSecondsRemaining, setCycleSecondsRemaining] = useState(5);
  const [totalSecondsRemaining, setTotalSecondsRemaining] = useState(15);
  const [emergencyEscalated, setEmergencyEscalated] = useState(false);
  const [dispatchedIncident, setDispatchedIncident] = useState(null);
  const [emergencyStatusMessage, setEmergencyStatusMessage] = useState(null);

  // Sensor telemetry streams with cross-coupled speed
  const geo = useGeolocation(isDriving);
  const accel = useAccelerometer(isDriving, geo.speedKmh);
  const gyro = useGyroscope(isDriving, geo.speedKmh);

  const telemetryBufferRef = useRef([]);
  const alarmTimerRef = useRef(null);
  const crashDetailsRef = useRef({ speedBefore: 70, impactMagnitude: 3.8 });

  // Start Driving
  const startDriving = () => {
    const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    setSessionId(newSessionId);
    setSessionStartTime(new Date());
    setIsDriving(true);
    setEmergencyEscalated(false);
    setDispatchedIncident(null);
    setEmergencyStatusMessage(null);
    telemetryBufferRef.current = [];
  };

  // Stop Driving
  const stopDriving = () => {
    setIsDriving(false);
    setSessionId(null);
    setSessionStartTime(null);
    geo.setCruiseSpeed(0);
    stopAlarmModal();
  };

  // Continuous Telemetry Buffer Batching (Sends to Mongo every 5s)
  useEffect(() => {
    if (!isDriving || !sessionId) return;

    const interval = setInterval(() => {
      const sample = {
        timestamp: Date.now(),
        speed: geo.speedKmh,
        accel: accel.accel,
        gyro: gyro.gyro,
        location: geo.location
      };
      telemetryBufferRef.current.push(sample);

      if (telemetryBufferRef.current.length >= 5) {
        const batchToSend = [...telemetryBufferRef.current];
        telemetryBufferRef.current = [];
        sendTelemetryBatch(sessionId, batchToSend).catch(err => {
          console.warn('Telemetry batching warning:', err.message);
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isDriving, sessionId, geo.speedKmh, accel.accel, gyro.gyro, geo.location]);

  // Crash Detection Continuous Monitor
  useEffect(() => {
    if (!isDriving || alarmActive || emergencyEscalated) return;

    const crashCheck = evaluateCrashCondition({
      currentSpeedKmh: geo.speedKmh,
      previousSpeedKmh: geo.speedHistory[geo.speedHistory.length - 2]?.speed || geo.speedKmh,
      accelMagnitudeG: accel.accel.magG,
      speedHistory: geo.speedHistory
    });

    if (crashCheck.isCrashDetected) {
      triggerCrashAlarm({
        speedBefore: crashCheck.recentMaxSpeed || geo.speedKmh || 70,
        impactMagnitude: crashCheck.impactMagnitude || 3.8,
        location: geo.location
      });
    }
  }, [isDriving, alarmActive, emergencyEscalated, geo.speedKmh, accel.accel.magG, geo.speedHistory, geo.location]);

  // Trigger Crash Alarm Function
  const triggerCrashAlarm = (details = {}) => {
    if (alarmTimerRef.current) clearInterval(alarmTimerRef.current);

    const speed = details.speedBefore || geo.topSpeedKmh || geo.speedKmh || 70;
    const impact = details.impactMagnitude || accel.peakG || accel.accel.magG || 3.8;
    const loc = details.location || geo.location;

    crashDetailsRef.current = { speedBefore: speed, impactMagnitude: impact, location: loc };

    setAlarmActive(true);
    setAlarmMuted(false);
    setAlarmCycle(1);
    setCycleSecondsRemaining(5);
    setTotalSecondsRemaining(15);
    setEmergencyStatusMessage(`🚨 CRASH ALERT (${speed} km/h, ${impact}g): 15s Countdown to Emergency Escalation`);

    // Play Web Audio Siren Alarm
    alarmSynth.startAlarm();

    let totalSec = 15;
    alarmTimerRef.current = setInterval(() => {
      totalSec -= 1;
      setTotalSecondsRemaining(totalSec);

      const cycle = Math.min(3, Math.ceil((16 - totalSec) / 5));
      const cycleSec = ((15 - totalSec) % 5) === 0 ? 5 : 5 - ((15 - totalSec) % 5);

      setAlarmCycle(cycle);
      setCycleSecondsRemaining(cycleSec);

      if (totalSec <= 0) {
        if (alarmTimerRef.current) clearInterval(alarmTimerRef.current);
        alarmSynth.stopAlarm();
        setAlarmActive(false);
        // Automatic Escalation when victim does not answer 3 alarm phases!
        executeEscalation(crashDetailsRef.current);
      }
    }, 1000);
  };

  // Mute Alarm Audio Siren
  const muteAlarmSiren = () => {
    alarmSynth.stopAlarm();
    setAlarmMuted(true);
  };

  // Dismiss Alarm ("I'm Safe - False Alarm")
  const dismissAlarm = () => {
    if (alarmTimerRef.current) {
      clearInterval(alarmTimerRef.current);
      alarmTimerRef.current = null;
    }
    alarmSynth.stopAlarm();
    setAlarmActive(false);
    setAlarmMuted(false);
    setEmergencyStatusMessage('✅ Alarm cancelled by user. Safe status confirmed.');
  };

  // Automatic Escalation Dispatch to Contacts, Ambulance, and Hospital
  const executeEscalation = async (details = {}) => {
    if (alarmTimerRef.current) {
      clearInterval(alarmTimerRef.current);
      alarmTimerRef.current = null;
    }
    alarmSynth.stopAlarm();
    setAlarmActive(false);
    setAlarmMuted(false);
    setEmergencyEscalated(true);

    const speedVal = details.speedBefore || crashDetailsRef.current.speedBefore || geo.topSpeedKmh || geo.speedKmh || 70;
    const impactVal = details.impactMagnitude || crashDetailsRef.current.impactMagnitude || accel.peakG || accel.accel.magG || 3.8;
    const locVal = details.location || crashDetailsRef.current.location || geo.location;

    setEmergencyStatusMessage(`🚨 EMERGENCY BROADCAST: Crash at ${speedVal} km/h (${impactVal}g) dispatched to 108 Ambulance Network!`);

    // Emit live WebSocket event directly for zero-latency multi-role dispatch
    if (socket) {
      socket.emit('emergency_crash_triggered', {
        incidentId: Date.now(),
        userId: 101,
        victimName: 'Rahul Verma (Driver)',
        location: locVal,
        speedBefore: speedVal,
        impactMagnitude: impactVal,
        timestamp: new Date()
      });
    }

    try {
      const res = await triggerEmergencyIncident({
        lat: locVal.lat,
        lng: locVal.lng,
        speedBefore: speedVal,
        impactMagnitude: impactVal,
        sessionId: sessionId || `session_${Date.now()}`,
        sensorSnapshot: { accel: accel.accel, gyro: gyro.gyro }
      });
      if (res.data) {
        setDispatchedIncident(res.data);
      }
    } catch (err) {
      console.warn('Dispatch API recorded via fallback:', err.message);
    }
  };

  const stopAlarmModal = () => {
    if (alarmTimerRef.current) clearInterval(alarmTimerRef.current);
    alarmSynth.stopAlarm();
    setAlarmActive(false);
    setAlarmMuted(false);
  };

  return (
    <DrivingSessionContext.Provider
      value={{
        isDriving,
        sessionId,
        sessionStartTime,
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
        dispatchedIncident,
        emergencyStatusMessage,
        triggerCrashAlarm,
        muteAlarmSiren,
        dismissAlarm,
        executeEscalation
      }}
    >
      {children}
    </DrivingSessionContext.Provider>
  );
};

export const useDrivingSession = () => {
  const context = useContext(DrivingSessionContext);
  if (!context) {
    throw new Error('useDrivingSession must be used within a DrivingSessionProvider');
  }
  return context;
};
