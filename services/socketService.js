// ========================================================
// FloodGuard - Authenticated Socket.IO Real-Time Hub
// Ensures Citizen -> Backend -> MongoDB -> Socket.IO -> EOC
// Private citizen coordinates are restricted to authorised EOC rooms.
// ========================================================

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { User, MonitoringArea } = require('../models');

let io = null;
const JWT_SECRET = process.env.JWT_SECRET || 'floodguard_dev_secret';

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }
  });

  // Authenticate socket connection
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        socket.user = { role: 'public' };
        return next();
      }
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(decoded.sub).select('_id name role isActive');
      if (!user || !user.isActive) {
        return next(new Error('Inactive or invalid user'));
      }
      socket.user = { id: user._id.toString(), name: user.name, role: user.role };
      return next();
    } catch (err) {
      socket.user = { role: 'public' };
      return next();
    }
  });

  io.on('connection', (socket) => {
    const isEoc = socket.user?.role === 'eoc' || socket.user?.role === 'admin';

    if (isEoc) {
      socket.join('eoc:all');
      socket.on('eoc:subscribe', ({ district, areaId } = {}) => {
        if (district) socket.join(`eoc:district:${district.toLowerCase()}`);
        if (areaId) socket.join(`eoc:area:${areaId}`);
      });
    } else {
      if (socket.user?.id) {
        socket.join(`user:${socket.user.id}`);
      }
      socket.on('citizen:subscribe', ({ district } = {}) => {
        if (district) socket.join(`public:district:${district.toLowerCase()}`);
      });
    }
  });

  return io;
}

/**
 * Resolves the active MonitoringArea in MongoDB containing [lng, lat].
 */
async function resolveMonitoringAreaForPoint(lng, lat) {
  if (typeof lng !== 'number' || typeof lat !== 'number' || Number.isNaN(lng) || Number.isNaN(lat)) {
    return null;
  }
  try {
    return await MonitoringArea.findOne({
      monitoringStatus: 'active',
      boundary: {
        $geoIntersects: {
          $geometry: { type: 'Point', coordinates: [lng, lat] }
        }
      }
    }).select('_id areaName districtId');
  } catch (err) {
    return null;
  }
}

/**
 * Emits real-time events ONLY after MongoDB persistence succeeds.
 * Sensitive citizen events go exclusively to authorised EOC rooms.
 */
function emitEocUpdate({ eventName, reason, areaId = null, district = 'Belagavi', payload = {} }) {
  if (!io) return;

  const message = {
    areaId: areaId ? areaId.toString() : null,
    district,
    reason,
    updatedAt: new Date().toISOString(),
    ...payload
  };

  const rooms = ['eoc:all', `eoc:district:${district.toLowerCase()}`];
  if (areaId) rooms.push(`eoc:area:${areaId}`);

  // Emit both the specific domain event and dashboard:refresh
  for (const room of rooms) {
    io.to(room).emit(eventName, message);
    io.to(room).emit('dashboard:refresh', message);
  }
}

/**
 * Emits non-sensitive public updates (e.g. resource status, public alerts) to citizen rooms.
 */
function emitPublicUpdate({ eventName, district = 'Belagavi', payload = {} }) {
  if (!io) return;
  io.to(`public:district:${district.toLowerCase()}`).emit(eventName, {
    district,
    updatedAt: new Date().toISOString(),
    ...payload
  });
}

function emitToUser(userId, eventName, payload = {}) {
  if (!io || !userId) return;
  io.to(`user:${userId.toString()}`).emit(eventName, {
    updatedAt: new Date().toISOString(),
    ...payload
  });
}

module.exports = {
  initSocket,
  resolveMonitoringAreaForPoint,
  emitEocUpdate,
  emitPublicUpdate,
  emitToUser
};
