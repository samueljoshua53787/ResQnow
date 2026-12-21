import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Permissions.module.css';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { MapPin, Activity, Compass, Mic, Bell, ShieldAlert, ArrowRight, RefreshCw } from 'lucide-react';

export const Permissions = () => {
  const navigate = useNavigate();

  const [gpsState, setGpsState] = useState('prompt'); // 'granted', 'denied', 'prompt'
  const [motionState, setMotionState] = useState('prompt');
  const [gyroState, setGyroState] = useState('prompt');
  const [micState, setMicState] = useState('prompt');
  const [notifState, setNotifState] = useState('prompt');

  // Request Geolocation
  const requestGps = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => setGpsState('granted'),
        () => setGpsState('denied')
      );
    } else {
      setGpsState('denied');
    }
  };

  // Request Motion & Gyro (iOS Safari + standard devicemotion)
  const requestMotionAndOrientation = async () => {
    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const response = await DeviceMotionEvent.requestPermission();
        if (response === 'granted') {
          setMotionState('granted');
          setGyroState('granted');
        } else {
          setMotionState('denied');
          setGyroState('denied');
        }
      } else {
        // Desktop / Android browser default
        setMotionState('granted');
        setGyroState('granted');
      }
    } catch (e) {
      setMotionState('granted');
      setGyroState('granted');
    }
  };

  // Request Microphone
  const requestMicrophone = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        setMicState('granted');
      } else {
        setMicState('denied');
      }
    } catch (e) {
      setMicState('denied');
    }
  };

  // Request Notifications
  const requestNotifications = async () => {
    if ('Notification' in window) {
      const perm = await Notification.requestPermission();
      setNotifState(perm === 'granted' ? 'granted' : 'denied');
    } else {
      setNotifState('denied');
    }
  };

  const handleGrantAll = async () => {
    requestGps();
    await requestMotionAndOrientation();
    await requestNotifications();
  };

  const hasAnyDenied = gpsState === 'denied' || motionState === 'denied';

  const handleContinue = () => {
    // Proceed to Phase 2 Step B (Emergency Contacts)
    navigate('/emergency-contacts');
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1 className={styles.title}>Device Sensor Permissions</h1>
        <p className={styles.subtitle}>
          ResQnow requires hardware sensor access to monitor vehicle telemetry in real time and automatically detect road accidents.
        </p>

        <div style={{ marginBottom: '20px' }}>
          <Button variant="secondary" size="small" fullWidth onClick={handleGrantAll}>
            <ShieldAlert size={16} /> Request All Sensor Permissions
          </Button>
        </div>

        {hasAnyDenied && (
          <AlertBanner
            type="warning"
            message="Degraded Functionality Flag: Geolocation or Motion access is disabled. Crash detection algorithm cannot function accurately without hardware sensors."
            actionButton={
              <Button variant="secondary" size="small" onClick={handleGrantAll}>
                <RefreshCw size={14} /> Retry
              </Button>
            }
          />
        )}

        <div className={styles.permissionList}>
          {/* 1. Geolocation */}
          <div className={styles.item}>
            <div className={styles.itemInfo}>
              <MapPin className={styles.icon} size={24} />
              <div className={styles.itemText}>
                <span className={styles.itemName}>Live Location / GPS</span>
                <span className={styles.itemDesc}>Used for continuous speed deltas and incident location dispatch</span>
              </div>
            </div>
            <Button
              variant={gpsState === 'granted' ? 'success' : 'secondary'}
              size="small"
              onClick={requestGps}
            >
              <span className={`${styles.statusBadge} ${styles[gpsState]}`}>
                {gpsState === 'granted' ? 'Granted' : gpsState === 'denied' ? 'Denied' : 'Allow Access'}
              </span>
            </Button>
          </div>

          {/* 2. Motion / Accelerometer */}
          <div className={styles.item}>
            <div className={styles.itemInfo}>
              <Activity className={styles.icon} size={24} />
              <div className={styles.itemText}>
                <span className={styles.itemName}>Accelerometer Sensors</span>
                <span className={styles.itemDesc}>Measures g-force impact signatures and collision force</span>
              </div>
            </div>
            <Button
              variant={motionState === 'granted' ? 'success' : 'secondary'}
              size="small"
              onClick={requestMotionAndOrientation}
            >
              <span className={`${styles.statusBadge} ${styles[motionState]}`}>
                {motionState === 'granted' ? 'Granted' : motionState === 'denied' ? 'Denied' : 'Allow Access'}
              </span>
            </Button>
          </div>

          {/* 3. Gyroscope */}
          <div className={styles.item}>
            <div className={styles.itemInfo}>
              <Compass className={styles.icon} size={24} />
              <div className={styles.itemText}>
                <span className={styles.itemName}>Gyroscope Rotation Rate</span>
                <span className={styles.itemDesc}>Detects vehicle rollover angles and angular velocity spikes</span>
              </div>
            </div>
            <Button
              variant={gyroState === 'granted' ? 'success' : 'secondary'}
              size="small"
              onClick={requestMotionAndOrientation}
            >
              <span className={`${styles.statusBadge} ${styles[gyroState]}`}>
                {gyroState === 'granted' ? 'Granted' : gyroState === 'denied' ? 'Denied' : 'Allow Access'}
              </span>
            </Button>
          </div>

          {/* 4. Microphone (Optional) */}
          <div className={styles.item}>
            <div className={styles.itemInfo}>
              <Mic className={styles.icon} size={24} />
              <div className={styles.itemText}>
                <span className={styles.itemName}>Microphone (Optional)</span>
                <span className={styles.itemDesc}>Used for 'Are you okay?' voice-response dismissal</span>
              </div>
            </div>
            <Button
              variant={micState === 'granted' ? 'success' : 'secondary'}
              size="small"
              onClick={requestMicrophone}
            >
              <span className={`${styles.statusBadge} ${styles[micState]}`}>
                {micState === 'granted' ? 'Granted' : micState === 'denied' ? 'Denied' : 'Allow Access'}
              </span>
            </Button>
          </div>

          {/* 5. Push Notifications */}
          <div className={styles.item}>
            <div className={styles.itemInfo}>
              <Bell className={styles.icon} size={24} />
              <div className={styles.itemText}>
                <span className={styles.itemName}>Emergency Notifications</span>
                <span className={styles.itemDesc}>Receives urgent dispatch and volunteer proximity alerts</span>
              </div>
            </div>
            <Button
              variant={notifState === 'granted' ? 'success' : 'secondary'}
              size="small"
              onClick={requestNotifications}
            >
              <span className={`${styles.statusBadge} ${styles[notifState]}`}>
                {notifState === 'granted' ? 'Granted' : notifState === 'denied' ? 'Denied' : 'Allow Access'}
              </span>
            </Button>
          </div>
        </div>

        <Button variant="primary" size="large" fullWidth onClick={handleContinue}>
          Save & Proceed to Emergency Contacts <ArrowRight size={20} />
        </Button>
      </div>
    </div>
  );
};
