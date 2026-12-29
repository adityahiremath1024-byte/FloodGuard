// ========================================================
// FloodGuard - MongoDB Connection Manager (Shared Database)
// Database Name: floodguard
// ========================================================

const mongoose = require('mongoose');

let isConnected = false;

/**
 * Connect to the shared `floodguard` MongoDB database.
 * Uses connection pooling and tracks connection state for health checks.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/floodguard';

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    });

    isConnected = conn.connection.readyState === 1;
    console.log(`[MongoDB] Connected to database "${conn.connection.name}" at ${conn.connection.host}:${conn.connection.port}`);
    return conn;
  } catch (err) {
    isConnected = false;
    console.error(`[MongoDB] Connection failed: ${err.message}`);
    console.error('[MongoDB] Ensure MongoDB Community Server / Atlas is running and MONGO_URI in .env is valid.');
    throw err;
  }
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return {
    connected: mongoose.connection.readyState === 1,
    state: states[mongoose.connection.readyState] || 'unknown',
    database: mongoose.connection.name || 'floodguard'
  };
}

module.exports = { connectDB, getDBStatus, isConnected: () => isConnected };
