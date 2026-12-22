const { sendSMS } = require('./smsService');
const { sendEmail } = require('./emailService');
const { query } = require('../config/db.mysql');
const { isMongoConnected, getMongoStore } = require('../config/db.mongo');
const NotificationLog = require('../models/mongo/notificationLog.model');
const logger = require('../utils/logger');
const thresholds = require('../config/thresholds');

const logNotification = async (incidentId, channel, recipient, message, status = 'sent') => {
  try {
    if (isMongoConnected()) {
      await NotificationLog.create({ incidentId, channel, recipient, message, status });
    } else {
      getMongoStore().notification_logs.push({
        incidentId,
        channel,
        recipient,
        message,
        status,
        timestamp: new Date()
      });
    }
  } catch (err) {
    logger.error('Failed to log notification record:', err.message);
  }
};

/**
 * Escalate Crash Alert to Emergency Contacts, Volunteers, and Ambulances
 */
const dispatchEmergencyEscalation = async ({ incidentId, user, location, speedBefore, impactMagnitude, severityAssessment, io }) => {
  logger.info(`🚨 STARTING EMERGENCY ESCALATION FOR INCIDENT #${incidentId} (User: ${user.name})`);

  const mapsLink = `https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=16/${location.lat}/${location.lng}`;
  const severityTag = severityAssessment
    ? ` [AI Severity Estimate: ${severityAssessment.severity} (${severityAssessment.confidence}% confidence, ${severityAssessment.priorityLevel} priority)]`
    : '';

  // 1. Alert Emergency Contacts (Max 4)
  const contacts = await query(`SELECT * FROM emergency_contacts WHERE user_id = ? LIMIT 4`, [user.id]);
  const alertText = `🚨 URGENT RESQNOW ALERT: High-speed crash detected for ${user.name}!${severityTag} Location: ${mapsLink}. Please respond or dispatch emergency assistance immediately.`;

  for (const contact of contacts) {
    await sendSMS(contact.phone, alertText);
    await logNotification(incidentId, 'sms', contact.phone, alertText);
  }

  // Also send an email notification to user if email is registered
  if (user.email) {
    await sendEmail({
      to: user.email,
      subject: `🚨 CRASH ALERT ESCALATION - Incident #${incidentId}`,
      text: alertText,
      html: `<div style="font-family:sans-serif; background:#0d0d0d; color:#fff; padding:20px; border-radius:8px;">
        <h2 style="color:#ff6b00;">🚨 RESQNOW EMERGENCY ESCALATION</h2>
        <p>A crash impact (${Number(impactMagnitude || 0).toFixed(1)} g) was detected for <strong>${user.name}</strong> while driving at <strong>${Number(speedBefore || 0).toFixed(1)} km/h</strong>.</p>
        ${severityAssessment ? `<p><strong>AI Severity Estimate:</strong> ${severityAssessment.severity} (${severityAssessment.confidence}% confidence, advisory dispatch priority: ${severityAssessment.priorityLevel})</p>` : ''}
        <p><a href="${mapsLink}" style="background:#ff6b00; color:#fff; padding:10px 16px; text-decoration:none; border-radius:4px; display:inline-block;">View Live Crash Location on Map</a></p>
      </div>`
    });
  }

  // 2. Broadcast to Nearby Volunteers via Socket.IO
  if (io) {
    io.emit('volunteer_crash_alert', {
      incidentId,
      victimName: user.name,
      location,
      radiusKm: thresholds.VOLUNTEER_ALERT_RADIUS_KM,
      timestamp: new Date()
    });
    await logNotification(incidentId, 'socket', 'nearby_volunteers', `Broadcasted to volunteers in ${thresholds.VOLUNTEER_ALERT_RADIUS_KM}km radius`);
  }

  // 3. Dispatch to Nearest Available Ambulance Drivers
  const ambulanceDrivers = await query(
    `SELECT ad.*, u.name as driver_name, u.email 
     FROM ambulance_drivers ad
     JOIN users u ON ad.user_id = u.id
     WHERE ad.is_verified = TRUE`
  );

  if (io) {
    io.emit('ambulance_crash_alert', {
      incidentId,
      victimId: user.id,
      victimName: user.name || 'Emergency Vehicle Driver',
      location,
      speedBefore: parseFloat(speedBefore) || 70,
      impactMagnitude: parseFloat(impactMagnitude) || 3.8,
      severityAssessment: severityAssessment || null,
      timestamp: new Date()
    });
    await logNotification(incidentId, 'socket', 'ambulance_network', `Dispatched to ${ambulanceDrivers.length} verified ambulance units`);
  }

  return {
    contactsNotified: contacts.length,
    ambulancesAlerted: ambulanceDrivers.length
  };
};

module.exports = {
  dispatchEmergencyEscalation,
  logNotification
};
