const { query } = require('../config/db.mysql');
const { isMongoConnected, getMongoStore } = require('../config/db.mongo');
const TelemetryLog = require('../models/mongo/telemetryLog.model');
const CrashEvent = require('../models/mongo/crashEvent.model');
const { dispatchEmergencyEscalation } = require('../services/notificationService');
const { classifyAccidentSeverity } = require('../ai');

/**
 * Trigger Crash Incident and Initiate Emergency Escalation
 */
const triggerEmergency = async (req, res) => {
  const user = req.user;
  const { lat, lng, speedBefore, impactMagnitude, speedDropKmh, speedAfter, tiltAngleDeg, sessionId, sensorSnapshot } = req.body;

  // 1. Run AI Accident Severity Classification Agent (advisory demonstration model with safe fallback)
  const severityAssessment = classifyAccidentSeverity({
    speedBefore,
    impactMagnitude,
    speedDropKmh,
    speedAfter,
    tiltAngleDeg,
    sensorSnapshot
  });

  // 2. Create MySQL Emergency Incident Record
  const result = await query(
    `INSERT INTO emergency_incidents (user_id, lat, lng, speed_before, impact_magnitude, status)
     VALUES (?, ?, ?, ?, ?, 'triggered')`,
    [user.id, lat, lng, speedBefore || 0, impactMagnitude || 0]
  );
  const incidentId = result.insertId;

  // 3. Create MongoDB Raw Sensor Snapshot + AI Severity Assessment Log
  const eventPayload = {
    incidentId,
    sessionId: sessionId || `session_${Date.now()}`,
    userId: user.id,
    timestamp: new Date(),
    location: { lat, lng },
    speedBefore: speedBefore || 0,
    impactMagnitude: impactMagnitude || 0,
    sensorSnapshot: sensorSnapshot || {},
    severityAssessment,
    outcome: 'escalated'
  };

  if (isMongoConnected()) {
    await CrashEvent.create(eventPayload);
  } else {
    getMongoStore().crash_events.push(eventPayload);
  }

  // 4. Dispatch Notification Escalation (Contacts, Volunteers, Ambulances) with AI Severity
  const io = req.app.get('io');
  const dispatchSummary = await dispatchEmergencyEscalation({
    incidentId,
    user,
    location: { lat, lng },
    speedBefore,
    impactMagnitude,
    severityAssessment,
    io
  });

  return res.status(201).json({
    success: true,
    message: '🚨 Emergency incident triggered successfully. Help is on the way!',
    data: {
      incidentId,
      status: 'triggered',
      severityAssessment,
      escalation: dispatchSummary
    }
  });
};

/**
 * Batch Log Telemetry Stream to MongoDB
 */
const logTelemetryBatch = async (req, res) => {
  const userId = req.user.id;
  const { sessionId, telemetryBatch } = req.body;

  if (!Array.isArray(telemetryBatch) || telemetryBatch.length === 0) {
    return res.status(400).json({ success: false, message: 'Telemetry batch must be a non-empty array.' });
  }

  const logs = telemetryBatch.map(item => ({
    sessionId,
    userId,
    timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
    speed: item.speed || 0,
    accel: item.accel || { x: 0, y: 0, z: 0, mag: 0 },
    gyro: item.gyro || { alpha: 0, beta: 0, gamma: 0 },
    location: item.location || { lat: 12.9716, lng: 77.5946 }
  }));

  if (isMongoConnected()) {
    await TelemetryLog.insertMany(logs);
  } else {
    getMongoStore().telemetry_logs.push(...logs);
  }

  return res.json({
    success: true,
    loggedCount: logs.length
  });
};

/**
 * Resolve or Cancel an Incident
 */
const resolveIncident = async (req, res) => {
  const { incidentId } = req.params;
  const { outcome = 'resolved' } = req.body; // 'resolved' or 'cancelled' or 'dismissed_okay'

  await query(
    `UPDATE emergency_incidents SET status = ?, resolved_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [outcome, incidentId]
  );

  const io = req.app.get('io');
  if (io) {
    io.emit('incident_status_updated', { incidentId, status: outcome });
  }

  return res.json({
    success: true,
    message: `Incident #${incidentId} marked as ${outcome}.`
  });
};

module.exports = {
  triggerEmergency,
  logTelemetryBatch,
  resolveIncident
};
