// 9. riverobservations – River and water-level monitoring (Module B)
const mongoose = require('mongoose');

const riverObservationSchema = new mongoose.Schema(
  {
    riverName: { type: String, required: true, trim: true },
    stationName: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    waterLevel: { type: Number, required: true },
    dangerLevel: { type: Number, required: true },
    discharge: { type: Number, default: 0 },
    trend: { type: String, enum: ['rising', 'steady', 'falling'], default: 'steady' },
    provider: { type: String, default: 'CWC' },
    observedAt: { type: Date, required: true }
  },
  { timestamps: true, collection: 'riverobservations' }
);

riverObservationSchema.index({ district: 1, observedAt: -1 });

module.exports = mongoose.model('RiverObservation', riverObservationSchema);
