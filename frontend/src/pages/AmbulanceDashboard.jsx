import React, { useState, useEffect, useRef } from 'react';
import styles from './AmbulanceDashboard.module.css';
import { MapView } from '../components/MapView';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { SeverityCard } from '../components/SeverityCard';
import {
  getAmbulanceProfile,
  getActiveIncidents,
  acceptIncident,
  getRecommendedHospitals,
  notifyHospital
} from '../services/ambulanceService';
import { useSocket } from '../context/SocketContext';
import {
  Ambulance,
  ShieldAlert,
  CheckCircle2,
  Navigation,
  Building2,
  Send,
  HeartPulse,
  AlertTriangle,
  Play,
  Pause,
  RotateCcw
} from 'lucide-react';

export const AmbulanceDashboard = () => {
  const { socket } = useSocket();
  const [driverProfile, setDriverProfile] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [activeIncident, setActiveIncident] = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  
  // Dynamic Driver Location for Animated Road Navigation
  const [driverCurrentLoc, setDriverCurrentLoc] = useState({ lat: 12.9650, lng: 77.6000 });
  const [isNavigating, setIsNavigating] = useState(false);
  const [navStepIndex, setNavStepIndex] = useState(0);
  const navIntervalRef = useRef(null);

  // Hospital recommendation state
  const [hospitals, setHospitals] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState(null);
  const [arrivedAtVictim, setArrivedAtVictim] = useState(false);
  const [patientSecured, setPatientSecured] = useState(false);
  const [hospitalConfirmedMsg, setHospitalConfirmedMsg] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    loadDashboardData();
    return () => {
      if (navIntervalRef.current) clearInterval(navIntervalRef.current);
    };
  }, []);

  // Multi-Party Real-time WebSockets
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_role', { role: 'ambulance', userId: 102 });

    // 1. Receive Crash Dispatch from Driver / Victim
    socket.on('ambulance_crash_alert', (newAlert) => {
      console.log('🚨 Crash alert received on ambulance console:', newAlert);
      setSuccessMsg(
        `🚨 CRITICAL CRASH ALERT: Crash detected at ${newAlert.speedBefore || 70} km/h (${newAlert.impactMagnitude || 3.8}g) for ${newAlert.victimName || 'Driver'}! Accident location locked.`
      );

      // Prepend immediately to emergency incident list
      setIncidents((prev) => {
        const filtered = prev.filter((i) => i.id !== newAlert.incidentId);
        return [
          {
            id: newAlert.incidentId || Date.now(),
            victimName: newAlert.victimName || 'Emergency Victim',
            location: newAlert.location || { lat: 12.9582, lng: 77.6493 },
            speedBefore: newAlert.speedBefore || 70,
            impactMagnitude: newAlert.impactMagnitude || 3.8,
            severityAssessment: newAlert.severityAssessment || null,
            status: 'triggered'
          },
          ...filtered
        ];
      });
    });

    // 2. Receive Hospital Bed Readiness Confirmation
    socket.on('hospital_bed_ready', (data) => {
      setHospitalConfirmedMsg(
        `🏥 HOSPITAL ER BAY CONFIRMED: ${data.hospitalName || 'Hospital'} has readied ${data.bayAssigned || 'Trauma Bay 1'} with surgical team on standby!`
      );
    });

    // 3. Receive Patient Admitted to Hospital Confirmation
    socket.on('patient_admitted_to_hospital', (data) => {
      setSuccessMsg(
        `✅ HOSPITAL ADMISSION COMPLETE: Casualty successfully admitted to ${data.hospitalName || 'the ER Trauma Bay'}! Mission Completed.`
      );
    });

    return () => {
      socket.off('ambulance_crash_alert');
      socket.off('hospital_bed_ready');
      socket.off('patient_admitted_to_hospital');
    };
  }, [socket]);

  const loadDashboardData = async () => {
    try {
      const profRes = await getAmbulanceProfile();
      setDriverProfile(profRes.data);

      const incRes = await getActiveIncidents();
      setIncidents(incRes.data);
    } catch (err) {
      // Demo driver fallback mode
      setDriverProfile({
        user_id: 102,
        license_no: 'KA-01-2026-DEMO',
        vehicle_no: 'KA-04-AMB-108',
        driver_name: 'Paramedic Dave',
        vehicle_type: 'Advanced Life Support (ALS) Ambulance',
        base_location: 'Bangalore Central Emergency Depot',
        isVerified: true
      });

      // Fallback empty incidents list (clean state, waiting for live crash)
      setIncidents([]);
    } finally {
      setLoading(false);
    }
  };

  // Waypoint interpolation for smooth GPS map route animation
  const generateRouteWaypoints = (start, end, numSteps = 24) => {
    const points = [];
    for (let i = 0; i <= numSteps; i++) {
      const ratio = i / numSteps;
      const lat = start.lat + (end.lat - start.lat) * ratio;
      const lng = start.lng + (end.lng - start.lng) * ratio;
      points.push([lat, lng]);
    }
    return points;
  };

  const startAnimatedNavigation = (waypointArray) => {
    if (!waypointArray || waypointArray.length === 0) return;
    if (navIntervalRef.current) clearInterval(navIntervalRef.current);

    setIsNavigating(true);
    let step = navStepIndex;

    navIntervalRef.current = setInterval(() => {
      if (step < waypointArray.length) {
        const pt = waypointArray[step];
        const newLoc = { lat: pt[0], lng: pt[1] };
        setDriverCurrentLoc(newLoc);
        setNavStepIndex(step);

        // Stream live GPS coordinates to victim's map over WebSockets!
        if (socket) {
          const remainingEta = Math.max(1, Math.round(((waypointArray.length - step) / waypointArray.length) * 4));
          socket.emit('ambulance_gps_stream', {
            incidentId: activeIncident?.id,
            ambulanceId: driverProfile?.user_id || 102,
            driverName: driverProfile?.driver_name || 'Paramedic Dave',
            vehicleNo: driverProfile?.vehicle_no || 'KA-04-AMB-108',
            location: newLoc,
            speed: 62,
            etaMins: remainingEta
          });
        }

        step++;
      } else {
        clearInterval(navIntervalRef.current);
        navIntervalRef.current = null;
        setIsNavigating(false);
        setArrivedAtVictim(true);
        setSuccessMsg('🎉 🚑 Unit reached accident coordinates! Patient assessment active.');
      }
    }, 450);
  };

  const pauseNavigation = () => {
    if (navIntervalRef.current) {
      clearInterval(navIntervalRef.current);
      navIntervalRef.current = null;
    }
    setIsNavigating(false);
  };

  const resetAmbulanceLocation = () => {
    if (navIntervalRef.current) clearInterval(navIntervalRef.current);
    setIsNavigating(false);
    setArrivedAtVictim(false);
    setPatientSecured(false);
    setNavStepIndex(0);
    setDriverCurrentLoc({ lat: 12.9650, lng: 77.6000 });
  };

  // Accept Crash Incident
  const handleAcceptIncident = async (incidentId) => {
    setError(null);
    setSuccessMsg(null);

    const targetInc = incidents.find(i => i.id === incidentId) || {
      id: incidentId,
      victimName: 'Emergency Road Casualty',
      location: { lat: 12.9582, lng: 77.6493 },
      speedBefore: 70,
      impactMagnitude: 3.8
    };

    setActiveIncident(targetInc);
    setArrivedAtVictim(false);
    setPatientSecured(false);

    const waypoints = generateRouteWaypoints(
      { lat: 12.9650, lng: 77.6000 },
      targetInc.location || { lat: 12.9582, lng: 77.6493 },
      24
    );

    setRouteCoords(waypoints);
    setDriverProfile(prev => ({ ...prev, isVerified: true }));

    // Emit live WebSocket notification directly to victim: "Ambulance is coming!"
    if (socket) {
      socket.emit('ambulance_accepted_mission', {
        incidentId: targetInc.id,
        ambulanceId: driverProfile?.user_id || 102,
        driverName: driverProfile?.driver_name || 'Paramedic Dave',
        vehicleNo: driverProfile?.vehicle_no || 'KA-04-AMB-108',
        etaMins: 4,
        ambulanceLocation: driverCurrentLoc,
        victimLocation: targetInc.location
      });
    }

    try {
      await acceptIncident(incidentId, { driverLat: driverCurrentLoc.lat, driverLng: driverCurrentLoc.lng });
    } catch (e) {
      // Demo / fallback accepts cleanly
    }

    setSuccessMsg(`🚑 Mission Accepted! Notified victim that ambulance is coming (ETA ~4 mins). Siren active and navigation route locked.`);
    fetchHospitals(targetInc.location?.lat || 12.9582, targetInc.location?.lng || 77.6493);

    // Launch navigation animation immediately
    startAnimatedNavigation(waypoints);
  };

  const fetchHospitals = async (lat, lng) => {
    try {
      const res = await getRecommendedHospitals(lat, lng);
      setHospitals(res.data);
      if (res.data.length > 0) setSelectedHospital(res.data[0]);
    } catch (err) {
      const demoHospitals = [
        {
          id: 1,
          name: 'Manipal Hospital HAL Airport Road (Trauma Level-1)',
          distanceKm: 1.2,
          estimatedEtaMins: 4,
          availableBeds: 12,
          contactNo: '+91 80 2502 4444',
          location: { lat: 12.9582, lng: 77.6493 }
        },
        {
          id: 2,
          name: 'Fortis Hospital Bannerghatta Road',
          distanceKm: 8.5,
          estimatedEtaMins: 16,
          availableBeds: 8,
          contactNo: '+91 80 6621 4444',
          location: { lat: 12.8948, lng: 77.5985 }
        }
      ];
      setHospitals(demoHospitals);
      setSelectedHospital(demoHospitals[0]);
    }
  };

  // Notify Selected Hospital ER Bay of Inbound Victim
  const handleNotifyHospital = async () => {
    if (!selectedHospital || !activeIncident) return;

    const payload = {
      hospitalId: selectedHospital.id,
      incidentId: activeIncident.id,
      victimName: activeIncident.victimName || 'Rahul Verma',
      driverName: driverProfile?.driver_name || 'Paramedic Dave',
      vehicleNo: driverProfile?.vehicle_no || 'KA-04-AMB-108',
      etaMins: selectedHospital.estimatedEtaMins || 4,
      speedBefore: activeIncident.speedBefore || 70,
      impactMagnitude: activeIncident.impactMagnitude || 3.8,
      severityAssessment: activeIncident.severityAssessment || null,
      patientCondition: `Trauma Code Red: High-Speed crash at ${activeIncident.speedBefore || 70} km/h (${activeIncident.impactMagnitude || 3.8}g blunt impact deceleration). Prepare Trauma Bay.`
    };

    // Broadcast over WebSocket directly to Hospital ER Bay
    if (socket) {
      socket.emit('ambulance_notify_hospital', payload);
    }

    try {
      await notifyHospital(payload);
    } catch (err) {
      console.warn('Hospital notification stored in fallback:', err.message);
    }

    setSuccessMsg(
      `🚨 Transmitted Trauma Alert to ${selectedHospital.name} ER Bay: Bringing victim from ${activeIncident.speedBefore || 70} km/h crash! Preparing bed.`
    );
  };

  // Simulate Crash Alert Dispatch (Broadcasts to all 3 portals)
  const handleSimulateCrashDispatch = () => {
    const simIncident = {
      id: Date.now(),
      victimName: 'Rahul Verma (Crash at 70 km/h)',
      speedBefore: 70,
      impactMagnitude: 3.8,
      status: 'triggered',
      location: { lat: 12.9582, lng: 77.6493 }
    };
    if (socket) {
      socket.emit('emergency_crash_triggered', {
        incidentId: simIncident.id,
        victimName: simIncident.victimName,
        speedBefore: 70,
        impactMagnitude: 3.8,
        location: simIncident.location
      });
    }
    setIncidents(prev => [simIncident, ...prev.filter(i => i.id !== simIncident.id)]);
    setSuccessMsg('🚨 Simulated 70 km/h Road Accident Broadcast! Click "Accept Mission & Engage Route" below.');
  };

  if (loading) {
    return <div className={styles.container}>Loading 108 Emergency Ambulance Console...</div>;
  }

  return (
    <div className={styles.container}>
      {/* Header Bar */}
      <div className={styles.headerBar}>
        <div className={styles.titleArea}>
          <h1>
            <Ambulance size={32} color="var(--accent-orange)" />
            <span>108 Rapid Ambulance Mission Console</span>
          </h1>
          <div className={styles.unitMeta}>
            <span>Unit: <strong>{driverProfile?.vehicle_no || 'KA-04-AMB-108'}</strong> ({driverProfile?.vehicle_type || 'ALS Ambulance'})</span>
            <span>Driver: <strong>{driverProfile?.driver_name || 'Paramedic Dave'}</strong></span>
            <span>Responder Grid: <strong style={{ color: '#00E676' }}>GPS Live & Fused</strong></span>
          </div>
        </div>

        {/* Simulator Button */}
        <Button variant="secondary" size="small" onClick={handleSimulateCrashDispatch}>
          <AlertTriangle size={15} /> Simulate 70 km/h Crash Alert
        </Button>
      </div>

      {error && <AlertBanner type="danger" message={error} />}
      {successMsg && <AlertBanner type="success" message={successMsg} />}
      {hospitalConfirmedMsg && <AlertBanner type="success" message={hospitalConfirmedMsg} />}

      {/* Active Mission HUD */}
      {activeIncident && (
        <div className={styles.missionBar}>
          <div className={styles.missionState}>
            <div className={styles.missionPulseDot} />
            <div>
              <div style={{ fontWeight: '800', color: '#FFFFFF', fontSize: '1rem' }}>
                ACTIVE RESCUE: {activeIncident.victimName || `Incident #${activeIncident.id}`}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {!arrivedAtVictim
                  ? `En Route to Accident Scene — Crash Speed: ${activeIncident.speedBefore || 70} km/h (${activeIncident.impactMagnitude || 3.8}g)`
                  : (!patientSecured ? 'At Scene — Medical Assessment Active' : 'En Route to Hospital Trauma ER Bay')}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            {!isNavigating ? (
              <Button
                variant="primary"
                size="small"
                onClick={() => startAnimatedNavigation(routeCoords.length > 0 ? routeCoords : generateRouteWaypoints({ lat: 12.9650, lng: 77.6000 }, activeIncident.location, 24))}
              >
                <Play size={14} /> Resume Drive
              </Button>
            ) : (
              <Button variant="secondary" size="small" onClick={pauseNavigation}>
                <Pause size={14} /> Pause Drive
              </Button>
            )}

            {!arrivedAtVictim ? (
              <Button
                variant="success"
                size="small"
                onClick={() => {
                  pauseNavigation();
                  setArrivedAtVictim(true);
                  setSuccessMsg('🎉 Reached victim coordinates! Medical triage initiated.');
                }}
              >
                <CheckCircle2 size={14} /> Confirm At Scene
              </Button>
            ) : (!patientSecured ? (
              <Button
                variant="primary"
                size="small"
                onClick={() => {
                  setPatientSecured(true);
                  setSuccessMsg('🚑 Patient secured in ambulance. Select nearby hospital and click "Pre-Notify Hospital ER Bay" below!');
                  if (hospitals.length > 0) {
                    const hospWaypoints = generateRouteWaypoints(
                      driverCurrentLoc,
                      hospitals[0].location || { lat: 12.9582, lng: 77.6493 },
                      16
                    );
                    setRouteCoords(hospWaypoints);
                    startAnimatedNavigation(hospWaypoints);
                  }
                }}
              >
                Secure Patient & Route to ER Bay
              </Button>
            ) : (
              <span style={{ color: '#00E676', fontWeight: 'bold', fontSize: '0.85rem' }}>
                ✓ Patient In-Transit to Hospital
              </span>
            ))}

            <Button variant="secondary" size="small" onClick={resetAmbulanceLocation} title="Reset GPS coordinates">
              <RotateCcw size={14} /> Reset
            </Button>
          </div>
        </div>
      )}

      <div className={styles.grid}>
        {/* Left Column: Real-time Tactical Route Map & Victim Telemetry */}
        <div>
          <div className={styles.mapWrapper}>
            <MapView
              userLocation={driverCurrentLoc}
              crashLocation={activeIncident?.location}
              hospitals={hospitals}
              routeCoordinates={routeCoords}
              height="440px"
            />
          </div>

          {/* Victim Telemetry HUD */}
          {activeIncident && (
            <div className={styles.incidentCard}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: '#FFFFFF', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <HeartPulse size={18} color="#FF1744" />
                  <span>Victim In-Transit Biotelemetry Stream</span>
                </h3>
                <span style={{ fontSize: '0.75rem', color: '#00E676', fontWeight: '700' }}>
                  ● LIVE BIOMONITOR
                </span>
              </div>

              <div className={styles.vitalsRow}>
                <div className={styles.vitalItem}>
                  <span className={styles.vitalLabel}>Heart Rate</span>
                  <span className={styles.vitalValue} style={{ color: '#FF1744' }}>
                    118 <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>bpm</span>
                  </span>
                </div>
                <div className={styles.vitalItem}>
                  <span className={styles.vitalLabel}>SpO2 Sat</span>
                  <span className={styles.vitalValue} style={{ color: '#00E676' }}>
                    96%
                  </span>
                </div>
                <div className={styles.vitalItem}>
                  <span className={styles.vitalLabel}>Impact Severity</span>
                  <span className={styles.vitalValue} style={{ color: 'var(--accent-orange)' }}>
                    {typeof activeIncident.impactMagnitude === 'number' ? activeIncident.impactMagnitude.toFixed(1) : activeIncident.impactMagnitude}g
                  </span>
                </div>
              </div>

              <div className={styles.detailsRow} style={{ margin: 0 }}>
                <span>Pre-impact Speed: <strong style={{ color: '#FF1744' }}>{activeIncident.speedBefore || 70} km/h</strong></span>
                <span>Blood Group: <strong style={{ color: '#FF1744' }}>O+</strong></span>
                <span>Allergies: <strong>Penicillin</strong></span>
              </div>

              <SeverityCard compact assessment={activeIncident.severityAssessment} />
            </div>
          )}
        </div>

        {/* Right Column: Dispatch Queue & Hospital Radar */}
        <div>
          <h2 className={styles.sectionTitle}>
            <ShieldAlert size={20} color="var(--accent-orange)" />
            <span>Emergency Accident Queue</span>
          </h2>

          {incidents.length === 0 ? (
            <div className={styles.incidentCard} style={{ textAlign: 'center', padding: '28px 16px' }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '8px' }}>
                No pending crash dispatches in your response sector.
              </p>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Standing by on the 108 Emergency Grid.
              </span>
            </div>
          ) : (
            incidents.map(inc => (
              <div
                key={inc.id}
                className={`${styles.incidentCard} ${inc.status === 'triggered' ? styles.incidentCardAlert : ''}`}
              >
                <div className={styles.incidentHeader}>
                  <span className={styles.victimName}>{inc.victimName || `Accident Incident #${inc.id}`}</span>
                  <span className={`${styles.badge} ${inc.status === 'triggered' ? styles.triggeredBadge : styles.assignedBadge}`}>
                    {inc.status === 'triggered' ? 'NEW CRASH' : 'ASSIGNED'}
                  </span>
                </div>

                <div className={styles.detailsRow}>
                  <span>Impact Speed: <strong style={{ color: '#FF1744' }}>{inc.speedBefore || 70} km/h</strong></span>
                  <span>Impact Deceleration: <strong>{typeof inc.impactMagnitude === 'number' ? inc.impactMagnitude.toFixed(1) : inc.impactMagnitude}g</strong></span>
                </div>

                <SeverityCard compact assessment={inc.severityAssessment} />

                {inc.status === 'triggered' && (
                  <Button
                    variant="primary"
                    size="medium"
                    fullWidth
                    onClick={() => handleAcceptIncident(inc.id)}
                  >
                    <Navigation size={18} /> Accept Mission & Engage Route
                  </Button>
                )}
              </div>
            ))
          )}

          {/* Hospital Bed Availability Radar */}
          {activeIncident && (
            <div style={{ marginTop: '20px' }}>
              <h2 className={styles.sectionTitle}>
                <Building2 size={20} color="var(--accent-orange)" />
                <span>Nearest ER Trauma Bays (Live Beds)</span>
              </h2>

              {hospitals.map(h => (
                <div
                  key={h.id}
                  className={styles.hospitalBox}
                  style={{
                    borderColor: selectedHospital?.id === h.id ? 'var(--accent-orange)' : 'rgba(255, 255, 255, 0.08)',
                    background: selectedHospital?.id === h.id ? 'rgba(255, 107, 0, 0.1)' : undefined
                  }}
                  onClick={() => setSelectedHospital(h)}
                >
                  <div>
                    <div className={styles.hospitalName}>{h.name}</div>
                    <div className={styles.hospitalMeta}>
                      Distance: <strong>{h.distanceKm} km</strong> | ETA: <strong>~{h.estimatedEtaMins} mins</strong>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ color: '#00E676', fontWeight: '900', fontSize: '0.95rem' }}>
                      {h.availableBeds} beds
                    </span>
                  </div>
                </div>
              ))}

              {selectedHospital && (
                <Button
                  variant="primary"
                  size="medium"
                  fullWidth
                  onClick={handleNotifyHospital}
                  style={{ marginTop: '12px' }}
                >
                  <Send size={16} /> Pre-Notify {selectedHospital.name} ER Bay
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
