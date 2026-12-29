// ========================================================
// FloodGuard - Unified Express + Socket.IO Server
// Serves both Citizen Portal and EOC Control Centre
// ========================================================

require('dotenv').config();
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { connectDB, getDBStatus } = require('./config/db');
const { initSocket } = require('./services/socketService');
const authRoutes = require('./routes/auth');
const citizenRoutes = require('./routes/citizen');
const eocRoutes = require('./routes/eoc');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

// Security & middleware (allow Leaflet CDN & local static assets)
app.use(
  helmet({
    contentSecurityPolicy: false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  })
);
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

// Static uploads & frontend portals
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname)));

// Health & MongoDB status endpoint
app.get('/api/health', (_req, res) => {
  const db = getDBStatus();
  res.status(db.connected ? 200 : 503).json({
    service: 'FloodGuard Unified Backend',
    status: db.connected ? 'ok' : 'degraded',
    database: db,
    realtime: 'socket.io',
    timestamp: new Date().toISOString()
  });
});

// Shared API routes
app.use('/api/auth', authRoutes);
app.use('/api/citizen', citizenRoutes);
app.use('/api/eoc', eocRoutes);

// Blueprint-requested API path aliases
app.use('/api/citizens', authRoutes);
app.use('/api/citizens', citizenRoutes);
app.use('/api', citizenRoutes);

// 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

// Initialize Socket.IO on HTTP server
initSocket(server);

async function startServer() {
  try {
    await connectDB();
  } catch (err) {
    if (process.env.ALLOW_DB_FALLBACK !== 'true') {
      console.error('[FloodGuard] Failed to start server without MongoDB connection.');
      process.exit(1);
    }
    console.warn('[FloodGuard] Starting in UI/Offline Preview Mode (MongoDB not running on 27017).');
  }

  server.listen(PORT, () => {
    console.log(`[FloodGuard] Server + Socket.IO running at http://localhost:${PORT}`);
    console.log(`[FloodGuard] Citizen Portal: http://localhost:${PORT}/citizen-login.html`);
    console.log(`[FloodGuard] EOC Control Centre: http://localhost:${PORT}/eoc-login.html`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server, startServer };
