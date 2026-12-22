const http = require('http');
const express = require('express');
const cors = require('cors');
const config = require('./config/env');
const logger = require('./utils/logger');
const errorHandler = require('./middleware/errorHandler');
const { initMySQL } = require('./config/db.mysql');
const { initMongoDB } = require('./config/db.mongo');
const { initSocketServer } = require('./sockets/socketServer');

// Process Crash Guard - Section 2 Rule 3
process.on('uncaughtException', (err) => {
  logger.error('CRITICAL UNCAUGHT EXCEPTION:', err.stack || err);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('CRITICAL UNHANDLED REJECTION at:', promise, 'reason:', reason);
});

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = initSocketServer(server);
app.set('io', io);

// Global Middleware
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    appName: 'ResQnow Backend API',
    timestamp: new Date().toISOString()
  });
});

// Register API Routes
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/user', require('./routes/user.routes'));
app.use('/api/emergency', require('./routes/emergency.routes'));
app.use('/api/ambulance', require('./routes/ambulance.routes'));
app.use('/api/hospital', require('./routes/hospital.routes'));
app.use('/api/ai', require('./routes/ai.routes'));

// Fallback 404 Route Handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized Error Handling Middleware - Must be last
app.use(errorHandler);

// Start Server
const startServer = async () => {
  try {
    // Initialize DB Connections
    await initMySQL();
    await initMongoDB();

    const PORT = config.PORT;
    server.listen(PORT, () => {
      logger.info(`================================================`);
      logger.info(`🚨 ResQnow Server running on http://localhost:${PORT}`);
      logger.info(`Environment: ${config.NODE_ENV}`);
      logger.info(`================================================`);
    });
  } catch (err) {
    logger.error('Failed to start ResQnow server:', err);
  }
};

startServer();
