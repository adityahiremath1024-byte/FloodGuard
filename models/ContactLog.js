// 16. contactlogs – Rescue team contact records (Module D)
// Distinguishes contacted vs situationStatus (unconfirmed / confirmed_safe / needs_assistance)
const mongoose = require('mongoose');

const contactLogSchema = new mongoose.Schema(
  {
    citizenId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    officerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    monitoringAreaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MonitoringArea', index: true },
    floodObservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'FloodObservation', index: true },
    contactMethod: { type: String, enum: ['phone', 'sms', 'email', 'field_check'], required: true },
    contactOutcome: { type: String, required: true, trim: true },
    situationStatus: {
      type: String,
      enum: ['unconfirmed', 'confirmed_safe', 'needs_assistance'],
      default: 'unconfirmed'
    },
    notes: { type: String, trim: true, default: '' },
    attemptedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'contactlogs' }
);

contactLogSchema.index({ citizenId: 1, monitoringAreaId: 1, attemptedAt: -1 });

module.exports = mongoose.model('ContactLog', contactLogSchema);
