const mongoose = require('mongoose');
const config = require('./env');
const logger = require('../utils/logger');

let isConnected = false;

// Fallback in-memory telemetry & log collections when MongoDB is offline
const mongoMemoryStore = {
  driving_sessions: [],
  telemetry_logs: [],
  crash_events: [],
  notification_logs: []
};

const initMongoDB = async () => {
  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.MONGO_URI, {
      serverSelectionTimeoutMS: 3000
    });
    isConnected = true;
    logger.info('Connected to MongoDB successfully');
  } catch (err) {
    logger.warn(`MongoDB connection failed (${err.message}). Activating Fallback Document Log Engine.`);
    isConnected = false;
  }
};

mongoose.connection.on('disconnected', () => {
  if (isConnected) {
    logger.warn('MongoDB disconnected. Retrying reconnection...');
    isConnected = false;
  }
});

const getMongoStore = () => mongoMemoryStore;
const isMongoConnected = () => isConnected;

module.exports = {
  initMongoDB,
  isMongoConnected,
  getMongoStore
};
