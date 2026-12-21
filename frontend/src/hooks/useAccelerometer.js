import { useState, useEffect, useRef, useCallback } from 'react';
import { calculateAccelMagnitudeG } from '../utils/crashDetection';

/**
 * High-Precision Accelerometer Hook
 * Supports real physical IMU sensors (iOS + Android + Web)
 * with low-pass filtering, gravity vector normalization,
 * and realistic vehicle dynamic physics simulation for desktop testing.
 */
export const useAccelerometer = (isDriving = false, simulatedSpeedKmh = 0) => {
  const [accel, setAccel] = useState({ x: 0, y: 0, z: 9.81, magG: 1.0 });
  const [rawAccel, setRawAccel] = useState({ x: 0, y: 0, z: 9.81 });
  const [peakG, setPeakG] = useState(1.0);
  const [permissionState, setPermissionState] = useState('prompt');
  const [hasHardwareSensor, setHasHardwareSensor] = useState(false);
  const [supported, setSupported] = useState(true);

  const prevAccelRef = useRef({ x: 0, y: 0, z: 9.81 });
  const prevSpeedRef = useRef(simulatedSpeedKmh);
  const isSimulatedRef = useRef(false);
  const simIntervalRef = useRef(null);

  // Request iOS 13+ Motion Permission
  const requestPermission = useCallback(async () => {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const response = await DeviceMotionEvent.requestPermission();
        setPermissionState(response);
        return response === 'granted';
      } catch (err) {
        console.warn('Accelerometer permission request failed:', err);
        setPermissionState('denied');
        return false;
      }
    }
    setPermissionState('granted');
    return true;
  }, []);

  // Hardware Motion Listener
  useEffect(() => {
    if (typeof window === 'undefined' || !window.DeviceMotionEvent) {
      setSupported(false);
      return;
    }

    let eventCount = 0;

    const handleMotion = (event) => {
      // Check if real hardware sensor is providing non-null values
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;

      const rawX = acc.x;
      const rawY = acc.y;
      const rawZ = acc.z;

      // Detect real hardware input
      if (rawX !== null && rawY !== null && rawZ !== null) {
        if (!hasHardwareSensor) {
          eventCount++;
          if (eventCount > 2) setHasHardwareSensor(true);
        }

        // Apply low-pass filter (Exponential Moving Average) to eliminate electronic jitter
        const alpha = 0.35; // filter smoothing factor
        const x = alpha * rawX + (1 - alpha) * prevAccelRef.current.x;
        const y = alpha * rawY + (1 - alpha) * prevAccelRef.current.y;
        const z = alpha * rawZ + (1 - alpha) * prevAccelRef.current.z;

        prevAccelRef.current = { x, y, z };

        const magG = calculateAccelMagnitudeG(x, y, z);

        setRawAccel({ x: rawX, y: rawY, z: rawZ });
        setAccel({
          x: parseFloat(x.toFixed(2)),
          y: parseFloat(y.toFixed(2)),
          z: parseFloat(z.toFixed(2)),
          magG: parseFloat(magG.toFixed(2))
        });

        setPeakG((prev) => Math.max(prev, parseFloat(magG.toFixed(2))));
      }
    };

    if (isDriving) {
      window.addEventListener('devicemotion', handleMotion, { passive: true });
    }

    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [isDriving, hasHardwareSensor]);

  // Physics Simulation Engine (When driving on devices without physical motion sensors)
  useEffect(() => {
    if (!isDriving || hasHardwareSensor) {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
      return;
    }

    // Generate realistic road vehicle dynamics:
    // 1. Base gravity vector (z ≈ 9.81 m/s²)
    // 2. Engine vibration harmonic noise (±0.03g to ±0.06g depending on speed)
    // 3. Longitudinal acceleration / braking Gs (dSpeed / dt)
    // 4. Centripetal lateral turn sway
    simIntervalRef.current = setInterval(() => {
      if (isSimulatedRef.current) return; // don't override manual crash spike

      const speed = simulatedSpeedKmh;
      const speedDelta = speed - prevSpeedRef.current;
      prevSpeedRef.current = speed;

      // Longitudinal acceleration force: 1 km/h/s ≈ 0.277 m/s²
      const longAccel = Math.min(Math.max(speedDelta * 0.15, -4.0), 3.0);

      // Micro road vibrations scaled by road speed
      const vibrationFactor = speed > 0 ? (0.05 + (speed / 120) * 0.08) : 0.01;
      const noiseX = (Math.random() - 0.5) * vibrationFactor * 9.81;
      const noiseY = (Math.random() - 0.5) * vibrationFactor * 9.81 + longAccel;
      const noiseZ = 9.81 + (Math.random() - 0.5) * (vibrationFactor * 0.5) * 9.81;

      const magG = calculateAccelMagnitudeG(noiseX, noiseY, noiseZ);

      setAccel({
        x: parseFloat(noiseX.toFixed(2)),
        y: parseFloat(noiseY.toFixed(2)),
        z: parseFloat(noiseZ.toFixed(2)),
        magG: parseFloat(magG.toFixed(2))
      });

      setPeakG((prev) => Math.max(prev, parseFloat(magG.toFixed(2))));
    }, 120);

    return () => {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    };
  }, [isDriving, hasHardwareSensor, simulatedSpeedKmh]);

  // Programmatic Simulator for Crash & Impact Testing
  const setSimulatedAccel = useCallback((x, y, z, magG) => {
    isSimulatedRef.current = true;
    setAccel({
      x: parseFloat(x.toFixed(2)),
      y: parseFloat(y.toFixed(2)),
      z: parseFloat(z.toFixed(2)),
      magG: parseFloat(magG.toFixed(2))
    });
    setPeakG((prev) => Math.max(prev, magG));

    // After 1.2s reset crash spike back to normal driving physics
    setTimeout(() => {
      isSimulatedRef.current = false;
    }, 1200);
  }, []);

  const resetPeakG = useCallback(() => {
    setPeakG(1.0);
  }, []);

  return {
    accel,
    rawAccel,
    peakG,
    supported,
    hasHardwareSensor,
    permissionState,
    requestPermission,
    setSimulatedAccel,
    resetPeakG
  };
};
