const { query } = require('../config/db.mysql');
const { getRouteCoordinates, calculateDistanceKm } = require('../services/routingService');
const { sendSMS } = require('../services/smsService');
const { classifyAccidentSeverity } = require('../ai');

/**
 * Get Ambulance Driver Profile & Verification Status
 */
const getDriverProfile = async (req, res) => {
  const userId = req.user.id;
  let drivers = await query(
    `SELECT ad.*, u.name, u.email 
     FROM ambulance_drivers ad
     JOIN users u ON ad.user_id = u.id
     WHERE ad.user_id = ?`,
    [userId]
  );

  if (drivers.length === 0) {
    await query(
      `INSERT INTO ambulance_drivers (user_id, license_no, vehicle_no, vehicle_type, base_location, is_verified)
       VALUES (?, 'KA-01-2026-DEMO', 'KA-04-AMB-108', 'Standard ALS Ambulance', 'Bangalore Central Depot', TRUE)`,
      [userId]
    );
    drivers = await query(
      `SELECT ad.*, u.name, u.email 
       FROM ambulance_drivers ad
       JOIN users u ON ad.user_id = u.id
       WHERE ad.user_id = ?`,
      [userId]
    );
  }

  const driver = drivers[0] || {
    user_id: userId,
    license_no: 'KA-01-2026-DEMO',
    vehicle_no: 'KA-04-AMB-108',
    vehicle_type: 'Standard ALS Ambulance',
    base_location: 'Bangalore Central Depot',
    is_verified: true
  };

  return res.json({
    success: true,
    data: {
      ...driver,
      isVerified: Boolean(driver.is_verified)
    }
  });
};

/**
 * Get Active Emergency Incidents
 */
const getActiveIncidents = async (req, res) => {
  const incidents = await query(
    `SELECT ei.*, u.name as victim_name, u.email as victim_email
     FROM emergency_incidents ei
     JOIN users u ON ei.user_id = u.id
     WHERE ei.status IN ('triggered', 'assigned')
     ORDER BY ei.created_at DESC`
  );

  return res.json({
    success: true,
    data: incidents.map(inc => ({
      id: inc.id,
      victimName: inc.victim_name,
      status: inc.status,
      ambulanceId: inc.ambulance_id,
      location: { lat: parseFloat(inc.lat), lng: parseFloat(inc.lng) },
      speedBefore: inc.speed_before,
      impactMagnitude: inc.impact_magnitude,
      severityAssessment: classifyAccidentSeverity({
        speedBefore: inc.speed_before,
        impactMagnitude: inc.impact_magnitude
      }),
      createdAt: inc.created_at
    }))
  });
};

/**
 * Accept Incident Assignment
 */
const acceptIncident = async (req, res) => {
  const userId = req.user.id;
  const { incidentId } = req.params;
  const { driverLat = 12.9716, driverLng = 77.5946 } = req.body;

  // Check driver verification status
  const drivers = await query(`SELECT * FROM ambulance_drivers WHERE user_id = ?`, [userId]);
  if (drivers.length === 0 || !drivers[0].is_verified) {
    return res.status(403).json({
      success: false,
      message: 'Driver profile must be verified by hospital/admin before accepting emergency incidents.'
    });
  }

  const driver = drivers[0];

  // Assign incident to driver
  await query(
    `UPDATE emergency_incidents SET ambulance_id = ?, status = 'assigned' WHERE id = ?`,
    [driver.id, incidentId]
  );

  // Fetch incident details
  const incidents = await query(`SELECT * FROM emergency_incidents WHERE id = ?`, [incidentId]);
  if (incidents.length === 0) {
    return res.status(404).json({ success: false, message: 'Incident not found.' });
  }

  const incident = incidents[0];

  // Compute turn-by-turn route to victim
  const routeToVictim = await getRouteCoordinates(driverLat, driverLng, parseFloat(incident.lat), parseFloat(incident.lng));

  const io = req.app.get('io');
  if (io) {
    const payload = {
      incidentId: parseInt(incidentId, 10),
      ambulanceId: driver.id,
      driverName: req.user.name,
      vehicleNo: driver.vehicle_no,
      etaMins: routeToVictim.durationMins || 4,
      location: { lat: driverLat, lng: driverLng },
      victimLocation: { lat: parseFloat(incident.lat), lng: parseFloat(incident.lng) }
    };
    io.emit('incident_accepted', payload);
    io.emit('ambulance_en_route_to_victim', payload);
  }

  return res.json({
    success: true,
    message: `Incident #${incidentId} accepted! Navigation routed to victim location.`,
    data: {
      incidentId: parseInt(incidentId, 10),
      victimLocation: { lat: parseFloat(incident.lat), lng: parseFloat(incident.lng) },
      route: routeToVictim
    }
  });
};

/**
 * Find Nearest Available Hospital with Bed Capacity
 */
const getRecommendedHospitals = async (req, res) => {
  const { lat, lng } = req.query;
  const currentLat = parseFloat(lat) || 12.9716;
  const currentLng = parseFloat(lng) || 77.5946;

  const hospitals = await query(`SELECT * FROM hospitals WHERE available_beds > 0`);

  const recommendations = hospitals.map(h => {
    const distanceKm = calculateDistanceKm(currentLat, currentLng, parseFloat(h.lat), parseFloat(h.lng));
    return {
      id: h.id,
      name: h.name,
      address: h.address,
      contactNo: h.contact_no,
      availableBeds: h.available_beds,
      totalCapacity: h.bed_capacity,
      location: { lat: parseFloat(h.lat), lng: parseFloat(h.lng) },
      distanceKm: parseFloat(distanceKm.toFixed(2)),
      estimatedEtaMins: Math.round(distanceKm * 2.5)
    };
  }).sort((a, b) => a.distanceKm - b.distanceKm);

  return res.json({
    success: true,
    data: recommendations
  });
};

/**
 * Notify Hospital of Incoming Victim
 */
const notifyHospital = async (req, res) => {
  const { hospitalId, incidentId, etaMins, patientCondition, vitals, victimName, speedBefore, impactMagnitude, severityAssessment } = req.body;

  const hospitals = await query(`SELECT * FROM hospitals WHERE id = ?`, [hospitalId]);
  if (hospitals.length === 0) {
    return res.status(404).json({ success: false, message: 'Hospital record not found.' });
  }

  const hospital = hospitals[0];

  // Fetch incident to get exact speed and impact
  let incidentSpeed = speedBefore || 70;
  let incidentImpact = impactMagnitude || 3.8;
  let victim = victimName || 'Rahul Verma';

  if (incidentId) {
    await query(`UPDATE emergency_incidents SET hospital_id = ? WHERE id = ?`, [hospitalId, incidentId]);
    const incidents = await query(`SELECT * FROM emergency_incidents WHERE id = ?`, [incidentId]);
    if (incidents.length > 0) {
      incidentSpeed = incidents[0].speed_before || incidentSpeed;
      incidentImpact = incidents[0].impact_magnitude || incidentImpact;
      if (incidents[0].victim_name) victim = incidents[0].victim_name;
    }
  }

  // Attach AI severity estimate (reuse provided assessment or compute with safe fallback)
  const resolvedSeverity =
    severityAssessment ||
    classifyAccidentSeverity({
      speedBefore: incidentSpeed,
      impactMagnitude: incidentImpact
    });

  // Send rich Socket alert to hospital room and network
  const io = req.app.get('io');
  if (io) {
    const payload = {
      hospitalId: parseInt(hospitalId, 10),
      hospitalName: hospital.name,
      incidentId,
      victimName: victim,
      driverName: req.user.name,
      vehicleNo: 'KA-04-AMB-108',
      etaMins: etaMins || 5,
      speedBefore: incidentSpeed,
      impactMagnitude: incidentImpact,
      severityAssessment: resolvedSeverity,
      patientCondition: patientCondition || `Trauma Alert: High-speed crash at ${incidentSpeed} km/h (${incidentImpact}g impact). Prepare Trauma Bay.`,
      vitals: vitals || { heartRate: 118, spo2: 95, bp: '105/65', gcs: 13, bloodGroup: 'O+', allergies: 'Penicillin' },
      timestamp: new Date()
    };
    io.emit('incoming_patient_alert', payload);
  }

  // Send SMS alert to hospital contact number
  const smsText = `🚨 INCOMING TRAUMA VICTIM: Ambulance ${req.user.name} arriving in ~${etaMins || 5} mins. Victim: ${victim} (Crash at ${incidentSpeed} km/h, AI Severity Estimate: ${resolvedSeverity.severity}). Prepare ER Bay.`;
  await sendSMS(hospital.contact_no, smsText);

  return res.json({
    success: true,
    message: `Hospital '${hospital.name}' notified! ER bay preparation requested.`
  });
};

module.exports = {
  getDriverProfile,
  getActiveIncidents,
  acceptIncident,
  getRecommendedHospitals,
  notifyHospital
};
