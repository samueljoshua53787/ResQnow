const mongoose = require('mongoose');

const notificationLogSchema = new mongoose.Schema({
  incidentId: { type: Number, required: true },
  channel: { type: String, enum: ['sms', 'email', 'socket', 'voice_call'], required: true },
  recipient: { type: String, required: true },
  message: { type: String, required: true },
  status: { type: String, enum: ['sent', 'failed', 'delivered'], default: 'sent' },
  timestamp: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
