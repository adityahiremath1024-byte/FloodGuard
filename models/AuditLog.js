// 21. auditlogs – Complete immutable activity history (Module F, Section 7.2)
// Never store passwords, JWTs, or secrets in audit logs
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, trim: true },
    collectionName: { type: String, required: true, trim: true },
    recordId: { type: mongoose.Schema.Types.ObjectId },
    previousValues: { type: mongoose.Schema.Types.Mixed },
    updatedValues: { type: mongoose.Schema.Types.Mixed },
    timestamp: { type: Date, default: Date.now },
    ipAddress: { type: String, trim: true }
  },
  { timestamps: false, collection: 'auditlogs' }
);

auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ collectionName: 1, timestamp: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
