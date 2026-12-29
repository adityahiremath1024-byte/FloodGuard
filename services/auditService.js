// ========================================================
// FloodGuard - Immutable Audit Log Service (Section 7.2)
// Never persists passwords, tokens, or secrets.
// ========================================================

const { AuditLog } = require('../models');

const SENSITIVE_KEYS = new Set(['password', 'passwordHash', 'token', 'jwt', 'secret']);

function sanitize(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitize);

  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) continue;
    clean[k] = typeof v === 'object' && v !== null && !(v instanceof Date) ? sanitize(v) : v;
  }
  return clean;
}

async function recordAudit({ actorId, action, collectionName, recordId, previousValues, updatedValues, req }) {
  try {
    if (!actorId) return null;
    return await AuditLog.create({
      actorId,
      action,
      collectionName,
      recordId,
      previousValues: sanitize(previousValues),
      updatedValues: sanitize(updatedValues),
      timestamp: new Date(),
      ipAddress: req ? (req.ip || req.headers['x-forwarded-for'] || '') : ''
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit record:', err.message);
    return null;
  }
}

module.exports = { recordAudit };
