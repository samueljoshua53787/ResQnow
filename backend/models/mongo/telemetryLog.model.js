const mongoose = require('mongoose');

const telemetryLogSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, index: true },
  userId: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now },
  speed: { type: Number, default: 0 },
  accel: {
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    z: { type: Number, default: 0 },
    mag: { type: Number, default: 0 }
  },
  gyro: {
    alpha: { type: Number, default: 0 },
    beta: { type: Number, default: 0 },
    gamma: { type: Number, default: 0 }
  },
  location: {
    lat: Number,
    lng: Number
  }
}, { timestamps: true });

module.exports = mongoose.model('TelemetryLog', telemetryLogSchema);
