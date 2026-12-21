const { Server } = require('socket.io');
const { handleSocketEvents } = require('./incidentSocket');
const logger = require('../utils/logger');

const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    handleSocketEvents(io, socket);
  });

  logger.info('Socket.IO Server Initialized');
  return io;
};

module.exports = {
  initSocketServer
};
