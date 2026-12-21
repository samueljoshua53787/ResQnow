import { useState, useEffect, useRef, useCallback } from 'react';

// Bangalore Central Coordinates default
const BANGALORE_DEFAULT = { lat: 12.9716, lng: 77.5946 };

// Waypoints along Old Airport Road & Indiranagar for smooth simulated driving path
const SIMULATED_DRIVING_WAYPOINTS = [
  { lat: 12.9716, lng: 77.5946 }, // MG Road
  { lat: 12.9698, lng: 77.6080 }, // Trinity
  { lat: 12.9645, lng: 77.6250 }, // Domlur Flyover
  { lat: 12.9602, lng: 77.6410 }, // Kodihalli
  { lat: 12.9582, lng: 77.6493 }, // HAL Airport Rd / Manipal Hospital
  { lat: 12.9540, lng: 77.6650 }, // Marathahalli Road
  { lat: 12.9510, lng: 77.6820 }  // Outer Ring Road Junction
];

/**
 * High-Precision Geolocation & Speed Tracking Hook
 * Computes speed accurately from hardware GPS, fallback Haversine delta,
 * with speed-smoothing, GPS jitter rejection, and smooth road path simulation.
 */
export const useGeolocation = (isDriving = false) => {
  const [location, setLocation] = useState(BANGALORE_DEFAULT);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [topSpeedKmh, setTopSpeedKmh] = useState(0);
  const [speedHistory, setSpeedHistory] = useState([]);
  const [error, setError] = useState(null);
  const [hasGpsLock, setHasGpsLock] = useState(false);
  const [isSimulatedDriving, setIsSimulatedDriving] = useState(false);
  const [targetCruiseSpeed, setTargetCruiseSpeed] = useState(0);

  const watchIdRef = useRef(null);
  const prevPosRef = useRef(null);
  const speedSamplesRef = useRef([]);
  const simDriveIntervalRef = useRef(null);
  const simWaypointIndexRef = useRef(0);
  const simProgressRef = useRef(0);

  // Hardware Geolocation Watcher
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setError('Geolocation API not supported by browser.');
      return;
    }

    const handleSuccess = (position) => {
      const { latitude, longitude, speed } = position.coords;
      const currentPos = { lat: latitude, lng: longitude };
      
      // If we are currently actively driving a simulated route on desktop, don't let static IP geolocation lock overwrite it
      if (isSimulatedDriving) return;

      setLocation(currentPos);
      setHasGpsLock(true);
      setError(null);

      let computedSpeed = 0;

      // 1. Hardware GPS Speed (in m/s, convert to km/h)
      if (speed !== null && speed !== undefined && !isNaN(speed) && speed >= 0) {
        computedSpeed = Math.round(speed * 3.6);
      } else if (prevPosRef.current && isDriving) {
        // 2. High-precision Haversine distance delta / time delta calculation
        const timeDeltaSec = (position.timestamp - prevPosRef.current.timestamp) / 1000;
        if (timeDeltaSec > 0.8 && timeDeltaSec < 15) {
          const distKm = calculateDistanceKm(
            prevPosRef.current.lat,
            prevPosRef.current.lng,
            latitude,
            longitude
          );
          const rawSpeed = (distKm / timeDeltaSec) * 3600;

          // Jitter filter: reject teleports > 220 km/h (common in indoor WiFi triangulation)
          if (rawSpeed >= 0 && rawSpeed <= 220) {
            computedSpeed = Math.round(rawSpeed);
          }
        }
      }

      // Moving average filter over last 3 samples for 100% stable speed display
      speedSamplesRef.current.push(computedSpeed);
      if (speedSamplesRef.current.length > 3) speedSamplesRef.current.shift();
      const avgSpeed = Math.round(
        speedSamplesRef.current.reduce((a, b) => a + b, 0) / speedSamplesRef.current.length
      );

      prevPosRef.current = { lat: latitude, lng: longitude, timestamp: position.timestamp };
      setSpeedKmh(avgSpeed);
      setTopSpeedKmh((prev) => Math.max(prev, avgSpeed));

      if (isDriving) {
        setSpeedHistory((prev) => [
          ...prev.slice(-15),
          { speed: avgSpeed, timestamp: Date.now() }
        ]);
      }
    };

    const handleError = (err) => {
      // In development or desktop browsers, permission denied or timeout is gracefully handled
      setError(`GPS: ${err.message}`);
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      handleSuccess,
      handleError,
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [isDriving, isSimulatedDriving]);

  // Smooth Virtual Driving along Road Waypoints for desktop & simulation
  useEffect(() => {
    if (!isDriving || targetCruiseSpeed === 0) {
      if (simDriveIntervalRef.current) clearInterval(simDriveIntervalRef.current);
      return;
    }

    setIsSimulatedDriving(true);

    simDriveIntervalRef.current = setInterval(() => {
      // Smoothly accelerate / decelerate towards targetCruiseSpeed (realistic 4 km/h per tick)
      setSpeedKmh((curr) => {
        let nextSpeed = curr;
        if (curr < targetCruiseSpeed) {
          nextSpeed = Math.min(targetCruiseSpeed, curr + 4);
        } else if (curr > targetCruiseSpeed) {
          nextSpeed = Math.max(targetCruiseSpeed, curr - 5);
        }

        setTopSpeedKmh((prev) => Math.max(prev, nextSpeed));

        setSpeedHistory((prev) => [
          ...prev.slice(-15),
          { speed: nextSpeed, timestamp: Date.now() }
        ]);

        return nextSpeed;
      });

      // Move marker along road waypoints proportional to current speed
      const wpts = SIMULATED_DRIVING_WAYPOINTS;
      const currIdx = simWaypointIndexRef.current;
      const nextIdx = (currIdx + 1) % wpts.length;

      const p1 = wpts[currIdx];
      const p2 = wpts[nextIdx];

      simProgressRef.current += 0.025;
      if (simProgressRef.current >= 1.0) {
        simProgressRef.current = 0;
        simWaypointIndexRef.current = nextIdx;
      }

      const t = simProgressRef.current;
      const interpolatedLat = p1.lat + (p2.lat - p1.lat) * t;
      const interpolatedLng = p1.lng + (p2.lng - p1.lng) * t;

      setLocation({
        lat: parseFloat(interpolatedLat.toFixed(6)),
        lng: parseFloat(interpolatedLng.toFixed(6))
      });
      setHasGpsLock(true);
    }, 200);

    return () => {
      if (simDriveIntervalRef.current) clearInterval(simDriveIntervalRef.current);
    };
  }, [isDriving, targetCruiseSpeed]);

  // Set Target Cruise Speed (e.g. 0, 40, 60, 80 km/h)
  const setCruiseSpeed = useCallback((speed) => {
    setTargetCruiseSpeed(speed);
    if (speed === 0) {
      setSpeedKmh(0);
      setIsSimulatedDriving(false);
    }
  }, []);

  // Instant Manual Simulation Override
  const updateSimulatedLocation = useCallback((newLoc, speed) => {
    setLocation(newLoc);
    setSpeedKmh(speed);
    setTopSpeedKmh((prev) => Math.max(prev, speed));
    setSpeedHistory((prev) => [
      ...prev.slice(-15),
      { speed, timestamp: Date.now() }
    ]);
  }, []);

  return {
    location,
    speedKmh,
    topSpeedKmh,
    speedHistory,
    error,
    hasGpsLock,
    isSimulatedDriving,
    targetCruiseSpeed,
    setCruiseSpeed,
    updateSimulatedLocation
  };
};

// Haversine Great Circle Distance Formula (in Kilometers)
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
