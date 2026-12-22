import React, { useState, useEffect } from 'react';
import styles from './HospitalDashboard.module.css';
import { Button } from '../components/Button';
import { AlertBanner } from '../components/AlertBanner';
import { SeverityCard } from '../components/SeverityCard';
import { getHospitalProfile, updateBedCapacity, getIncomingPatients } from '../services/hospitalService';
import { useSocket } from '../context/SocketContext';
import {
  Building2,
  BedDouble,
  UserCheck,
  Plus,
  Minus,
  Activity,
  Clock,
  CheckSquare,
  Square,
  Siren,
  CheckCircle2,
  Send
} from 'lucide-react';

// Web Audio chime for incoming trauma casualties
const playHospitalChime = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch (e) {
    // Ignore audio autoplay restrictions
  }
};

export const HospitalDashboard = () => {
  const { socket } = useSocket();
  const [profile, setProfile] = useState(null);
  
  // Categorized ER Bed State
  const [traumaBeds, setTraumaBeds] = useState({ available: 4, total: 6 });
  const [icuBeds, setIcuBeds] = useState({ available: 3, total: 8 });
  const [erObsBeds, setErObsBeds] = useState({ available: 11, total: 20 });
  const [surgeryOtReady, setSurgeryOtReady] = useState(true);

  // Incoming patients list
  const [patients, setPatients] = useState([]);
  const [checklistState, setChecklistState] = useState({});
  const [bedPreparedMap, setBedPreparedMap] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Live ETA countdown timer interval
  useEffect(() => {
    const timer = setInterval(() => {
      setPatients(prev =>
        prev.map(p => {
          if (p.status === 'assigned' && p.etaSeconds > 0) {
            return { ...p, etaSeconds: p.etaSeconds - 1 };
          }
          return p;
        })
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    loadHospitalData();
  }, []);

  // Real-time WebSocket Listeners
  useEffect(() => {
    if (!socket) return;

    socket.emit('join_role', { role: 'hospital', userId: 103 });

    socket.on('incoming_patient_alert', (data) => {
      console.log('🚨 Incoming patient alert received on hospital console:', data);
      playHospitalChime();
      
      const speed = data.speedBefore || 70;
      const impact = data.impactMagnitude || 3.8;
      const driver = data.vehicleNo || data.driverName || 'Unit KA-04-AMB-108';
      const victim = data.victimName || 'Trauma Casualty';

      setSuccessMsg(
        `🚨 INCOMING TRAUMA CODE RED! Ambulance ${driver} bringing ${victim} from a ${speed} km/h crash (${impact}g impact). ETA: ~${data.etaMins || 4} mins. Prepare Trauma Bay & Surgical Assistance!`
      );
      
      const newPatient = {
        incidentId: data.incidentId || Date.now(),
        patientName: victim,
        driverName: driver,
        etaSeconds: (data.etaMins || 4) * 60,
        triageLevel: 'red',
        speedBefore: speed,
        impactMagnitude: impact,
        severityAssessment: data.severityAssessment || null,
        heartRate: data.vitals?.heartRate || 118,
        spo2: data.vitals?.spo2 || 95,
        bp: data.vitals?.bp || '105/65',
        gcs: data.vitals?.gcs || 13,
        bloodGroup: data.vitals?.bloodGroup || 'O+',
        allergies: data.vitals?.allergies || 'Penicillin',
        condition: data.patientCondition,
        status: 'assigned'
      };

      setPatients(prev => {
        const filtered = prev.filter(p => p.incidentId !== newPatient.incidentId);
        return [newPatient, ...filtered];
      });
    });

    return () => {
      socket.off('incoming_patient_alert');
    };
  }, [socket]);

  const loadHospitalData = async () => {
    try {
      const profRes = await getHospitalProfile();
      setProfile(profRes.data);

      const patRes = await getIncomingPatients();
      if (patRes.data && patRes.data.length > 0) {
        setPatients(patRes.data.map(p => ({
          ...p,
          etaSeconds: 240,
          triageLevel: 'red',
          heartRate: 116,
          spo2: 95,
          bp: '105/65',
          gcs: 13,
          bloodGroup: 'O+',
          allergies: 'Penicillin'
        })));
      } else {
        // Fallback clean state waiting for live incoming ambulance dispatch
        setPatients([]);
      }
    } catch (err) {
      setProfile({
        name: 'Manipal Hospital HAL Airport Road (Trauma Center)',
        registration_no: 'HOSP-BLR-001',
        contact_no: '+91 80 2502 4444',
        address: '98 HAL Old Airport Rd, Kodihalli, Bengaluru 560017'
      });
    } finally {
      setLoading(false);
    }
  };

  // Stepper Bed Count Handlers
  const handleTraumaBedChange = (delta) => {
    setTraumaBeds(prev => {
      const nextAvail = Math.max(0, Math.min(prev.total, prev.available + delta));
      syncBedsWithBackend(nextAvail + icuBeds.available + erObsBeds.available);
      return { ...prev, available: nextAvail };
    });
  };

  const handleIcuBedChange = (delta) => {
    setIcuBeds(prev => {
      const nextAvail = Math.max(0, Math.min(prev.total, prev.available + delta));
      syncBedsWithBackend(traumaBeds.available + nextAvail + erObsBeds.available);
      return { ...prev, available: nextAvail };
    });
  };

  const handleErObsBedChange = (delta) => {
    setErObsBeds(prev => {
      const nextAvail = Math.max(0, Math.min(prev.total, prev.available + delta));
      syncBedsWithBackend(traumaBeds.available + icuBeds.available + nextAvail);
      return { ...prev, available: nextAvail };
    });
  };

  const syncBedsWithBackend = async (totalAvailable) => {
    try {
      await updateBedCapacity({
        availableBeds: totalAvailable,
        bedCapacity: traumaBeds.total + icuBeds.total + erObsBeds.total
      });
    } catch (err) {
      console.warn('Bed sync warning:', err.message);
    }
  };

  const toggleChecklistItem = (incidentId, itemKey) => {
    setChecklistState(prev => ({
      ...prev,
      [`${incidentId}_${itemKey}`]: !prev[`${incidentId}_${itemKey}`]
    }));
  };

  // 1. Hospital Prepares Bed & Transmits Confirmation to Ambulance & Victim
  const handlePrepareBed = (patient) => {
    setBedPreparedMap(prev => ({ ...prev, [patient.incidentId]: true }));

    const hospitalName = profile?.name || 'Manipal Hospital Trauma Center';
    const bay = 'Trauma Bay 1 (Resuscitation)';

    if (socket) {
      socket.emit('hospital_prepare_bed', {
        hospitalId: profile?.id || 1,
        hospitalName,
        incidentId: patient.incidentId,
        bayAssigned: bay
      });
    }

    setSuccessMsg(`✅ ${bay} & Trauma Surgical Team reserved! Broadcasted confirmation to Ambulance & Victim.`);
  };

  // 2. Mark Admitted & Occupy Bed
  const handleAdmitPatient = (patient) => {
    setPatients(prev =>
      prev.map(p => (p.incidentId === patient.incidentId ? { ...p, status: 'admitted' } : p))
    );
    if (traumaBeds.available > 0) {
      handleTraumaBedChange(-1);
    }

    const hospitalName = profile?.name || 'Manipal Hospital Trauma Center';
    if (socket) {
      socket.emit('hospital_patient_admitted', {
        hospitalId: profile?.id || 1,
        hospitalName,
        incidentId: patient.incidentId,
        patientName: patient.patientName
      });
    }

    setSuccessMsg(`✅ Patient ${patient.patientName} admitted to Trauma Bay 1. Biotelemetry transferred to ICU console.`);
  };

  // Simulate Inbound Casualty
  const handleSimulateInboundPatient = () => {
    playHospitalChime();
    const newSim = {
      incidentId: Date.now(),
      patientName: 'Rahul Verma (High-Speed Crash at 70 km/h)',
      driverName: 'Unit KA-04-AMB-108 (Paramedic Dave)',
      etaSeconds: 240,
      triageLevel: 'red',
      speedBefore: 70,
      impactMagnitude: 3.8,
      heartRate: 118,
      spo2: 95,
      bp: '105/65',
      gcs: 13,
      bloodGroup: 'O+',
      allergies: 'Penicillin, NSAIDs',
      status: 'assigned'
    };

    setPatients(prev => [newSim, ...prev]);
    setSuccessMsg('🚨 Inbound Trauma Casualty Alert Received: 70 km/h crash impact. Trauma Bay reservation active.');
  };

  const totalAvailable = traumaBeds.available + icuBeds.available + erObsBeds.available;
  const totalCapacity = traumaBeds.total + icuBeds.total + erObsBeds.total;
  const occupancyPercent = Math.round(((totalCapacity - totalAvailable) / totalCapacity) * 100);

  const hasCodeRed = patients.some(p => p.status === 'assigned' && p.triageLevel === 'red');

  if (loading) {
    return <div className={styles.container}>Loading Hospital ER Command Console...</div>;
  }

  return (
    <div className={styles.container}>
      {/* Top Hospital Operations Header */}
      <div className={styles.headerBar}>
        <div>
          <div className={styles.hospitalTitle}>
            <Building2 size={30} color="var(--accent-orange)" />
            <span>{profile?.name || 'Manipal Hospital HAL Airport Road'}</span>
          </div>
          <div className={styles.hospitalMeta}>
            <span>Reg: <strong>{profile?.registration_no || 'HOSP-BLR-001'}</strong></span>
            <span>Emergency Line: <strong>{profile?.contact_no || '+91 80 2502 4444'}</strong></span>
            <span>Trauma Level: <strong>Level-1 Trauma & Emergency Surgery</strong></span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className={`${styles.erCodeBadge} ${hasCodeRed ? styles.codeRed : styles.codeGreen}`}>
            {hasCodeRed ? <Siren size={15} /> : <CheckCircle2 size={15} />}
            {hasCodeRed ? 'CODE RED: INBOUND CRITICAL TRAUMA' : 'ER STATUS: NORMAL CAPACITY'}
          </span>

          <Button variant="secondary" size="small" onClick={handleSimulateInboundPatient}>
            <Activity size={14} /> Simulate 70 km/h Inbound Casualty
          </Button>
        </div>
      </div>

      {error && <AlertBanner type="danger" message={error} />}
      {successMsg && <AlertBanner type="success" message={successMsg} />}

      <div className={styles.grid}>
        {/* Left Column: ER Emergency Beds & Capacity Manager */}
        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className={styles.sectionTitle}>
              <BedDouble size={22} color="var(--accent-orange)" />
              <span>ER Bed Command Matrix</span>
            </h2>
            <span style={{ fontSize: '0.8rem', color: '#00E676', fontWeight: '800' }}>
              {totalAvailable} of {totalCapacity} Free
            </span>
          </div>

          {/* Real-time Overall Occupancy Bar */}
          <div className={styles.capacityBarWrapper}>
            <div className={styles.capacityBarHeader}>
              <span>ER Department Total Occupancy</span>
              <span><strong>{occupancyPercent}%</strong> Occupied</span>
            </div>
            <div className={styles.capacityTrack}>
              <div
                className={styles.capacityFill}
                style={{
                  width: `${occupancyPercent}%`,
                  backgroundColor: occupancyPercent > 85 ? '#FF1744' : (occupancyPercent > 65 ? '#FF6B00' : '#00E676')
                }}
              />
            </div>
          </div>

          {/* Multi-Category Bed Allocation Matrix */}
          <div className={styles.bedGrid}>
            {/* Trauma Resuscitation Bays */}
            <div className={styles.bedCategoryBox} style={{ borderLeft: '3px solid #FF1744' }}>
              <div className={styles.bedCategoryName}>Trauma Bays (Resus)</div>
              <div className={styles.bedCategoryCount}>
                {traumaBeds.available}
                <span className={styles.bedCategoryTotal}>/ {traumaBeds.total}</span>
              </div>
              <div className={styles.stepperRow}>
                <button
                  className={styles.stepperBtn}
                  onClick={() => handleTraumaBedChange(-1)}
                  disabled={traumaBeds.available <= 0}
                  title="Occupy Trauma Bay"
                >
                  <Minus size={14} />
                </button>
                <button
                  className={styles.stepperBtn}
                  onClick={() => handleTraumaBedChange(1)}
                  disabled={traumaBeds.available >= traumaBeds.total}
                  title="Free Trauma Bay"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* ICU Trauma Beds */}
            <div className={styles.bedCategoryBox} style={{ borderLeft: '3px solid #FF6B00' }}>
              <div className={styles.bedCategoryName}>ICU Beds (Ventilator)</div>
              <div className={styles.bedCategoryCount}>
                {icuBeds.available}
                <span className={styles.bedCategoryTotal}>/ {icuBeds.total}</span>
              </div>
              <div className={styles.stepperRow}>
                <button
                  className={styles.stepperBtn}
                  onClick={() => handleIcuBedChange(-1)}
                  disabled={icuBeds.available <= 0}
                  title="Occupy ICU Bed"
                >
                  <Minus size={14} />
                </button>
                <button
                  className={styles.stepperBtn}
                  onClick={() => handleIcuBedChange(1)}
                  disabled={icuBeds.available >= icuBeds.total}
                  title="Free ICU Bed"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* ER Observation Bays */}
            <div className={styles.bedCategoryBox} style={{ borderLeft: '3px solid #00E676' }}>
              <div className={styles.bedCategoryName}>ER Observation</div>
              <div className={styles.bedCategoryCount}>
                {erObsBeds.available}
                <span className={styles.bedCategoryTotal}>/ {erObsBeds.total}</span>
              </div>
              <div className={styles.stepperRow}>
                <button
                  className={styles.stepperBtn}
                  onClick={() => handleErObsBedChange(-1)}
                  disabled={erObsBeds.available <= 0}
                  title="Occupy Observation Bed"
                >
                  <Minus size={14} />
                </button>
                <button
                  className={styles.stepperBtn}
                  onClick={() => handleErObsBedChange(1)}
                  disabled={erObsBeds.available >= erObsBeds.total}
                  title="Free Observation Bed"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            {/* Trauma OT Operating Theater */}
            <div className={styles.bedCategoryBox} style={{ borderLeft: '3px solid #00B0FF' }}>
              <div className={styles.bedCategoryName}>Trauma Surgery OT</div>
              <div className={styles.bedCategoryCount} style={{ fontSize: '1.25rem', color: surgeryOtReady ? '#00E676' : '#FFD600' }}>
                {surgeryOtReady ? 'OT-1 READY' : 'OT IN USE'}
              </div>
              <div className={styles.stepperRow}>
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => setSurgeryOtReady(!surgeryOtReady)}
                  style={{ width: '100%', fontSize: '0.72rem', padding: '4px 6px' }}
                >
                  Toggle OT Status
                </Button>
              </div>
            </div>
          </div>

          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4', margin: 0 }}>
            * Bed matrix dynamically broadcasts in real-time to the 108 Emergency Ambulance network for auto-routing.
          </p>
        </div>

        {/* Right Column: Live Incoming Trauma Patients Queue */}
        <div className={styles.card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className={styles.sectionTitle}>
              <Activity size={22} color="var(--accent-orange)" />
              <span>Live Inbound Trauma Patient Radar</span>
            </h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {patients.filter(p => p.status === 'assigned').length} Active En Route
            </span>
          </div>

          {patients.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
              <CheckCircle2 size={36} color="#00E676" style={{ margin: '0 auto 12px' }} />
              <p style={{ fontWeight: '600' }}>No inbound trauma casualties currently en route.</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Trauma bays are standing by on the 108 automated emergency network.
              </p>
            </div>
          ) : (
            patients.map(p => {
              const etaMins = Math.floor((p.etaSeconds || 0) / 60);
              const etaSecs = (p.etaSeconds || 0) % 60;
              const isEnRoute = p.status === 'assigned';
              const isBedPrepared = bedPreparedMap[p.incidentId];

              return (
                <div
                  key={p.incidentId}
                  className={`${styles.patientCard} ${p.triageLevel === 'red' ? styles.codeRedCard : ''}`}
                >
                  <div className={styles.patientHeader}>
                    <div>
                      <div className={styles.patientName}>
                        {p.patientName} (Incident #{p.incidentId})
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        Inbound via <strong>{p.driverName || '108 Rapid Unit'}</strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={`${styles.triageTag} ${p.triageLevel === 'red' ? styles.tagRed : styles.tagYellow}`}>
                        {p.triageLevel === 'red' ? 'TRIAGE: RED (IMMEDIATE)' : 'TRIAGE: YELLOW'}
                      </span>

                      {isEnRoute ? (
                        <span className={styles.etaBadge}>
                          <Clock size={13} /> ETA ~{etaMins}m {etaSecs < 10 ? `0${etaSecs}` : etaSecs}s
                        </span>
                      ) : (
                        <span style={{ color: '#00E676', fontWeight: '800', fontSize: '0.8rem' }}>
                          ✓ ADMITTED TO BAY
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pre-Arrival Vitals Telemetry HUD */}
                  <div className={styles.vitalsGrid}>
                    <div className={styles.vitalItem}>
                      <span className={styles.vitalLabel}>Heart Rate</span>
                      <span className={styles.vitalValue} style={{ color: '#FF1744' }}>
                        {p.heartRate || 118} bpm
                      </span>
                    </div>
                    <div className={styles.vitalItem}>
                      <span className={styles.vitalLabel}>SpO2 Sat</span>
                      <span className={styles.vitalValue} style={{ color: '#00E676' }}>
                        {p.spo2 || 95}%
                      </span>
                    </div>
                    <div className={styles.vitalItem}>
                      <span className={styles.vitalLabel}>Blood Pressure</span>
                      <span className={styles.vitalValue}>
                        {p.bp || '105/65'}
                      </span>
                    </div>
                    <div className={styles.vitalItem}>
                      <span className={styles.vitalLabel}>Blood Group</span>
                      <span className={styles.vitalValue} style={{ color: 'var(--accent-orange)' }}>
                        {p.bloodGroup || 'O+'}
                      </span>
                    </div>
                  </div>

                  {/* Mechanism of Crash Details */}
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                    <span>Crash Velocity: <strong style={{ color: '#FF1744' }}>{p.speedBefore || 70} km/h</strong></span>
                    <span>Impact Force: <strong>{typeof p.impactMagnitude === 'number' ? p.impactMagnitude.toFixed(1) : p.impactMagnitude}g</strong></span>
                    <span>Allergies: <strong style={{ color: '#FFD600' }}>{p.allergies || 'Penicillin'}</strong></span>
                  </div>

                  {/* AI Accident Severity Estimate (Advisory Only) */}
                  <SeverityCard compact assessment={p.severityAssessment} />

                  {/* Pre-Arrival Preparation Protocol Checklist */}
                  <div className={styles.checklistGrid}>
                    <div
                      className={`${styles.checkItem} ${checklistState[`${p.incidentId}_bay`] ? styles.done : ''}`}
                      onClick={() => toggleChecklistItem(p.incidentId, 'bay')}
                    >
                      {checklistState[`${p.incidentId}_bay`] ? <CheckSquare size={16} /> : <Square size={16} />}
                      <span>Trauma Bay 1 Resus Prepared</span>
                    </div>

                    <div
                      className={`${styles.checkItem} ${checklistState[`${p.incidentId}_blood`] ? styles.done : ''}`}
                      onClick={() => toggleChecklistItem(p.incidentId, 'blood')}
                    >
                      {checklistState[`${p.incidentId}_blood`] ? <CheckSquare size={16} /> : <Square size={16} />}
                      <span>Blood Bank: 2 Units O- Crossmatched</span>
                    </div>

                    <div
                      className={`${styles.checkItem} ${checklistState[`${p.incidentId}_surgeon`] ? styles.done : ''}`}
                      onClick={() => toggleChecklistItem(p.incidentId, 'surgeon')}
                    >
                      {checklistState[`${p.incidentId}_surgeon`] ? <CheckSquare size={16} /> : <Square size={16} />}
                      <span>Trauma Surgeon On Standby</span>
                    </div>

                    <div
                      className={`${styles.checkItem} ${checklistState[`${p.incidentId}_ct`] ? styles.done : ''}`}
                      onClick={() => toggleChecklistItem(p.incidentId, 'ct')}
                    >
                      {checklistState[`${p.incidentId}_ct`] ? <CheckSquare size={16} /> : <Square size={16} />}
                      <span>Emergency CT Scan Cleared</span>
                    </div>
                  </div>

                  {/* Simultaneous Coordination Actions */}
                  {isEnRoute ? (
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {!isBedPrepared ? (
                        <Button
                          variant="primary"
                          size="medium"
                          fullWidth
                          onClick={() => handlePrepareBed(p)}
                        >
                          <Send size={16} /> Acknowledge & Prepare Trauma Bay 1 (Notify Ambulance & Victim)
                        </Button>
                      ) : (
                        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px', background: 'rgba(0, 230, 118, 0.12)', border: '1px solid rgba(0, 230, 118, 0.3)', borderRadius: '6px', color: '#00E676', fontWeight: 'bold', fontSize: '0.85rem' }}>
                          ✓ Trauma Bay 1 & Medical Team Prepared (Dispatched to Ambulance & Victim)
                        </div>
                      )}

                      <Button
                        variant="success"
                        size="medium"
                        fullWidth
                        onClick={() => handleAdmitPatient(p)}
                      >
                        <UserCheck size={18} /> Confirm Patient Received & Admit to Trauma Bay
                      </Button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => {
                          setPatients(prev => prev.filter(pt => pt.incidentId !== p.incidentId));
                          setSuccessMsg(`Patient #${p.incidentId} discharged from ER queue.`);
                        }}
                      >
                        Complete Case & Clear from Radar
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
