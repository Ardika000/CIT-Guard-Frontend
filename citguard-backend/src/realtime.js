const { Server } = require('socket.io');
const { verifyAccessToken } = require('./auth');

let io = null;

function initRealtime(httpServer, corsOrigin) {
  io = new Server(httpServer, { cors: { origin: corsOrigin, credentials: true } });

  // Token dikirim lewat socket.handshake.auth agar tidak masuk URL atau access log.
  io.use((socket, next) => {
    try {
      socket.user = verifyAccessToken(socket.handshake.auth?.token);
      next();
    } catch {
      const error = new Error('unauthorized');
      error.data = { code: 'unauthorized' };
      next(error);
    }
  });

  io.on('connection', (socket) => {
    console.log(`[WS] Dashboard tersambung: ${socket.id} (${socket.user.username})`);
    socket.on('disconnect', () => console.log(`[WS] Dashboard terputus: ${socket.id}`));
  });
}

function emit(eventName, payload) {
  if (io) io.emit(eventName, payload);
}

module.exports = { initRealtime, emit };
