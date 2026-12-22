const mongoose = require('mongoose');

const crashEventSchema = new mongoose.Schema({
  incidentId: { type: Number, required: true },
  sessionId: { type: String, required: true },
  userId: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  location: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  speedBefore: { type: Number, required: true },
  impactMagnitude: { type: Number, required: true },
  sensorSnapshot: {
    accel: { x: Number, y: Number, z: Number },
    gyro: { alpha: Number, beta: Number, gamma: Number }
  },
  severityAssessment: {
    severity: { type: String, enum: ['Minor', 'Moderate', 'Severe'] },
    confidence: { type: Number },
    priorityLevel: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'] },
    explanation: { type: String },
    modelSource: { type: String },
    isFallback: { type: Boolean }
  },
  outcome: { type: String, enum: ['escalated', 'dismissed_okay', 'cancelled'], default: 'escalated' }
}, { timestamps: true });

module.exports = mongoose.model('CrashEvent', crashEventSchema);
