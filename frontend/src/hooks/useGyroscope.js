import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * High-Precision Gyroscope & Attitude Hook
 * Supports physical orientation sensors (iOS + Android + Web)
 * with low-pass angular filtering, shortest-angle interpolation,
 * and realistic vehicle roll/pitch/yaw physics for desktop testing.
 */
export const useGyroscope = (isDriving = false, simulatedSpeedKmh = 0) => {
  const [gyro, setGyro] = useState({ alpha: 0, beta: 0, gamma: 0 });
  const [hasHardwareSensor, setHasHardwareSensor] = useState(false);
  const [supported, setSupported] = useState(true);
  const [permissionState, setPermissionState] = useState('prompt');

  const prevGyroRef = useRef({ alpha: 0, beta: 0, gamma: 0 });
  const isSimulatedRef = useRef(false);
  const simIntervalRef = useRef(null);
  const headingAngleRef = useRef(142); // Initial Bangalore vehicle heading (degrees)

  // Request iOS 13+ Orientation Permission
  const requestPermission = useCallback(async () => {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const response = await DeviceOrientationEvent.requestPermission();
        setPermissionState(response);
        return response === 'granted';
      } catch (err) {
        console.warn('Gyroscope permission request failed:', err);
        setPermissionState('denied');
        return false;
      }
    }
    setPermissionState('granted');
    return true;
  }, []);

  // Hardware Orientation Event Listener
  useEffect(() => {
    if (typeof window === 'undefined' || !window.DeviceOrientationEvent) {
      setSupported(false);
      return;
    }

    let eventCount = 0;

    const handleOrientation = (event) => {
      const rawAlpha = event.alpha;
      const rawBeta = event.beta;
      const rawGamma = event.gamma;

      // Detect genuine hardware gyro data
      if (rawAlpha !== null && rawBeta !== null && rawGamma !== null) {
        if (!hasHardwareSensor) {
          eventCount++;
          if (eventCount > 2) setHasHardwareSensor(true);
        }

        // Low-pass filter for smooth display without jitter
        const alphaSmoothing = 0.3;
        const prev = prevGyroRef.current;

        // Smooth shortest angular distance for alpha (0 - 360 deg)
        let diffAlpha = rawAlpha - prev.alpha;
        if (diffAlpha > 180) diffAlpha -= 360;
        if (diffAlpha < -180) diffAlpha += 360;
        const smoothAlpha = (prev.alpha + diffAlpha * alphaSmoothing + 360) % 360;

        const smoothBeta = prev.beta + (rawBeta - prev.beta) * alphaSmoothing;
        const smoothGamma = prev.gamma + (rawGamma - prev.gamma) * alphaSmoothing;

        prevGyroRef.current = { alpha: smoothAlpha, beta: smoothBeta, gamma: smoothGamma };

        setGyro({
          alpha: Math.round(smoothAlpha),
          beta: Math.round(smoothBeta),
          gamma: Math.round(smoothGamma)
        });
      }
    };

    if (isDriving) {
      window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    }

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isDriving, hasHardwareSensor]);

  // Realistic Vehicle Attitude Simulation (When running on desktop without physical gyro)
  useEffect(() => {
    if (!isDriving || hasHardwareSensor) {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
      return;
    }

    simIntervalRef.current = setInterval(() => {
      if (isSimulatedRef.current) return;

      const speed = simulatedSpeedKmh;

      // If driving, smoothly drift vehicle heading slightly along roads
      if (speed > 5) {
        headingAngleRef.current = (headingAngleRef.current + (Math.sin(Date.now() / 4000) * 0.4) + 360) % 360;
      }

      // Pitch (nose dive under braking, squat under acceleration)
      const simulatedPitch = speed > 0 ? Math.sin(Date.now() / 2500) * 1.5 : 0;

      // Roll (body roll on curves)
      const simulatedRoll = speed > 10 ? Math.cos(Date.now() / 3200) * (speed / 30) : 0;

      setGyro({
        alpha: Math.round(headingAngleRef.current),
        beta: Math.round(simulatedPitch),
        gamma: Math.round(simulatedRoll)
      });
    }, 120);

    return () => {
      if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    };
  }, [isDriving, hasHardwareSensor, simulatedSpeedKmh]);

  // Programmatic Simulator for Crash & Rollover Testing
  const setSimulatedGyro = useCallback((alpha, beta, gamma) => {
    isSimulatedRef.current = true;
    setGyro({
      alpha: Math.round(alpha),
      beta: Math.round(beta),
      gamma: Math.round(gamma)
    });

    // Reset after crash animation
    setTimeout(() => {
      isSimulatedRef.current = false;
    }, 1200);
  }, []);

  return {
    gyro,
    supported,
    hasHardwareSensor,
    permissionState,
    requestPermission,
    setSimulatedGyro
  };
};
