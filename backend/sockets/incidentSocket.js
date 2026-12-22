const logger = require('../utils/logger');
const { classifyAccidentSeverity } = require('../ai');

const handleSocketEvents = (io, socket) => {
  logger.info(`New Socket Client Connected: ${socket.id}`);

  // Join Role & User Rooms
  socket.on('join_role', ({ role, userId }) => {
    socket.userId = userId;
    socket.role = role;
    socket.join(`${role}_room`);
    if (userId) {
      socket.join(`user_${userId}`);
    }
    logger.info(`Socket ${socket.id} (User #${userId}) joined: ${role}_room`);
  });

  // 1. Driver / Victim: Crash Trigger or SOS Broadcast
  socket.on('emergency_crash_triggered', (data) => {
    logger.info(`🚨 Socket: Emergency Crash Triggered by User #${data.userId || socket.userId}:`, data);

    // Ensure every broadcast includes an AI severity estimate (with safe fallback)
    const severityAssessment =
      data.severityAssessment ||
      classifyAccidentSeverity({
        speedBefore: data.speedBefore || 70,
        impactMagnitude: data.impactMagnitude || 3.8,
        speedDropKmh: data.speedDropKmh,
        tiltAngleDeg: data.tiltAngleDeg,
        sensorSnapshot: data.sensorSnapshot
      });

    // Broadcast to ambulance network
    io.emit('ambulance_crash_alert', {
      incidentId: data.incidentId || Date.now(),
      victimId: data.userId || socket.userId,
      victimName: data.victimName || 'Emergency Vehicle Driver',
      location: data.location || { lat: 12.9582, lng: 77.6493 },
      speedBefore: data.speedBefore || 70,
      impactMagnitude: data.impactMagnitude || 3.8,
      severityAssessment,
      timestamp: new Date()
    });
  });

  // 2. Ambulance: Mission Accepted -> Notify Victim
  socket.on('ambulance_accepted_mission', (data) => {
    logger.info(`🚑 Socket: Ambulance Unit Accepted Mission for Incident #${data.incidentId}:`, data);

    const payload = {
      incidentId: data.incidentId,
      ambulanceId: data.ambulanceId || socket.userId || 102,
      driverName: data.driverName || 'Ambulance Unit 108',
      vehicleNo: data.vehicleNo || 'KA-04-AMB-108',
      etaMins: data.etaMins || 4,
      location: data.ambulanceLocation || { lat: 12.9650, lng: 77.6000 },
      victimLocation: data.victimLocation,
      timestamp: new Date()
    };

    // Broadcast to all (especially victim in user_room)
    io.emit('ambulance_en_route_to_victim', payload);
    io.emit('incident_accepted', payload);
  });

  // 3. Ambulance: Live GPS Stream as it drives -> Update Victim's Map
  socket.on('ambulance_gps_stream', (data) => {
    io.emit('ambulance_live_tracking', {
      incidentId: data.incidentId,
      ambulanceId: data.ambulanceId || socket.userId,
      driverName: data.driverName || 'Ambulance Unit 108',
      vehicleNo: data.vehicleNo || 'KA-04-AMB-108',
      location: data.location,
      speed: data.speed || 55,
      etaMins: data.etaMins || 3,
      timestamp: new Date()
    });
  });

  // 4. Ambulance: Pre-Notify Hospital ER Bay
  socket.on('ambulance_notify_hospital', (data) => {
    logger.info(`🏥 Socket: Hospital Notified by Ambulance for Incident #${data.incidentId}:`, data);

    const payload = {
      hospitalId: data.hospitalId,
      incidentId: data.incidentId,
      victimName: data.victimName || 'Trauma Casualty',
      driverName: data.driverName || 'Ambulance Unit 108',
      vehicleNo: data.vehicleNo || 'KA-04-AMB-108',
      etaMins: data.etaMins || 5,
      speedBefore: data.speedBefore || 70,
      impactMagnitude: data.impactMagnitude || 3.8,
      severityAssessment: data.severityAssessment || null,
      patientCondition: data.patientCondition || 'Severe Impact Collision - Trauma Alert',
      vitals: data.vitals || { heartRate: 118, spo2: 95, bp: '105/65', gcs: 13, bloodGroup: 'O+' },
      timestamp: new Date()
    };

    io.emit('incoming_patient_alert', payload);
  });

  // 5. Hospital ER Bay: Acknowledge & Prepare Bed -> Notify Ambulance & Victim
  socket.on('hospital_prepare_bed', (data) => {
    logger.info(`🏥 Socket: Hospital Prepared Bed for Incident #${data.incidentId}:`, data);

    const payload = {
      hospitalId: data.hospitalId,
      hospitalName: data.hospitalName || 'Manipal Hospital Trauma Center',
      incidentId: data.incidentId,
      bayAssigned: data.bayAssigned || 'Trauma Bay 1 (Resus)',
      status: 'bed_prepared',
      message: `Trauma Bay & Surgical Team Ready at ${data.hospitalName || 'Hospital'}!`,
      timestamp: new Date()
    };

    io.emit('hospital_bed_ready', payload);
  });

  // 6. Hospital ER Bay: Patient Admitted
  socket.on('hospital_patient_admitted', (data) => {
    logger.info(`🏥 Socket: Patient Admitted to Hospital for Incident #${data.incidentId}:`, data);

    io.emit('patient_admitted_to_hospital', {
      hospitalId: data.hospitalId,
      incidentId: data.incidentId,
      patientName: data.patientName,
      status: 'admitted',
      timestamp: new Date()
    });
  });

  // General Location Ping
  socket.on('location_ping', (data) => {
    socket.broadcast.emit('driver_location_update', {
      socketId: socket.id,
      userId: socket.userId,
      role: socket.role,
      location: data.location,
      speed: data.speed,
      timestamp: new Date()
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    logger.info(`Socket Client Disconnected: ${socket.id}`);
  });
};

module.exports = {
  handleSocketEvents
};
