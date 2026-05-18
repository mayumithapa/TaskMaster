const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const config = require('../config');

let io = null;

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: config.cors.origin,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, config.jwt.secret);
      socket.userId = decoded.sub;
      return next();
    } catch (err) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('team:join', (teamId) => {
      if (teamId) socket.join(`team:${teamId}`);
    });

    socket.on('team:leave', (teamId) => {
      if (teamId) socket.leave(`team:${teamId}`);
    });
  });

  return io;
};

const getIO = () => io;

const emitToUser = (userId, event, payload) => {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
};

const emitToTeam = (teamId, event, payload) => {
  if (!io || !teamId) return;
  io.to(`team:${String(teamId)}`).emit(event, payload);
};

module.exports = { initSocket, getIO, emitToUser, emitToTeam };
