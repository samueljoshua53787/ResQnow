const { query } = require('../config/db.mysql');
const { classifyAccidentSeverity } = require('../ai');

/**
 * Get Hospital Profile & Emergency Bed Status
 */
const getHospitalProfile = async (req, res) => {
  const userId = req.user.id;
  const hospitals = await query(`SELECT * FROM hospitals WHERE user_id = ?`, [userId]);

  if (hospitals.length === 0) {
    // If hospital user record created without hospital entry, create default
    const result = await query(
      `INSERT INTO hospitals (user_id, name, registration_no, address, contact_no, bed_capacity, available_beds)
       VALUES (?, ?, 'REG-DEFAULT', 'Bangalore Hospital Hub', '+91 80 108', 30, 10)`,
      [userId, req.user.name]
    );
    const created = await query(`SELECT * FROM hospitals WHERE id = ?`, [result.insertId]);
    return res.json({ success: true, data: created[0] });
  }

  return res.json({
    success: true,
    data: hospitals[0]
  });
};

/**
 * Update Available Bed Count in Real Time
 */
const updateBedCapacity = async (req, res) => {
  const userId = req.user.id;
  const { availableBeds, bedCapacity } = req.body;

  const hospitals = await query(`SELECT id FROM hospitals WHERE user_id = ?`, [userId]);
  if (hospitals.length === 0) {
    return res.status(404).json({ success: false, message: 'Hospital profile not found.' });
  }

  const hospitalId = hospitals[0].id;

  if (bedCapacity !== undefined) {
    await query(`UPDATE hospitals SET bed_capacity = ? WHERE id = ?`, [bedCapacity, hospitalId]);
  }

  if (availableBeds !== undefined) {
    await query(`UPDATE hospitals SET available_beds = ? WHERE id = ?`, [availableBeds, hospitalId]);
  }

  const updated = await query(`SELECT * FROM hospitals WHERE id = ?`, [hospitalId]);

  // Broadcast real-time bed count change to active ambulances via Socket.IO
  const io = req.app.get('io');
  if (io) {
    io.emit('hospital_beds_updated', {
      hospitalId,
      name: updated[0].name,
      availableBeds: updated[0].available_beds,
      totalCapacity: updated[0].bed_capacity
    });
  }

  return res.json({
    success: true,
    message: 'Hospital bed capacity updated in real time!',
    data: updated[0]
  });
};

/**
 * Get Incoming Patients Queue for Hospital
 */
const getIncomingPatients = async (req, res) => {
  const userId = req.user.id;
  const hospitals = await query(`SELECT id FROM hospitals WHERE user_id = ?`, [userId]);
  const hospitalId = hospitals.length > 0 ? hospitals[0].id : null;

  // Active assigned emergency incidents
  const incidents = await query(
    `SELECT ei.*, u.name as victim_name
     FROM emergency_incidents ei
     JOIN users u ON ei.user_id = u.id
     WHERE ei.status IN ('assigned', 'in_transit')
     ORDER BY ei.created_at DESC`
  );

  return res.json({
    success: true,
    data: incidents.map(inc => ({
      incidentId: inc.id,
      patientName: inc.victim_name,
      status: inc.status,
      speedBefore: inc.speed_before,
      impactMagnitude: inc.impact_magnitude,
      severityAssessment: classifyAccidentSeverity({
        speedBefore: inc.speed_before,
        impactMagnitude: inc.impact_magnitude
      }),
      location: { lat: parseFloat(inc.lat), lng: parseFloat(inc.lng) },
      createdAt: inc.created_at
    }))
  });
};

module.exports = {
  getHospitalProfile,
  updateBedCapacity,
  getIncomingPatients
};
