const mongoose = require('mongoose');

const drivingSessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true },
  userId: { type: Number, required: true },
  startTime: { type: Date, default: Date.now },
  endTime: { type: Date, default: null },
  isActive: { type: Boolean, default: true },
  routePoints: [
    {
      lat: Number,
      lng: Number,
      speed: Number,
      timestamp: Date
    }
  ]
}, { timestamps: true });

module.exports = mongoose.model('DrivingSession', drivingSessionSchema);
