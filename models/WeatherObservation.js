// 8. weatherobservations – Weather and rainfall (Module B)
const mongoose = require('mongoose');

const weatherObservationSchema = new mongoose.Schema(
  {
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', required: true },
    provider: { type: String, required: true, default: 'IMD' },
    observationType: { type: String, default: 'rainfall_and_warning' },
    rainfallMm: { type: Number, default: 0 },
    temperature: { type: Number },
    humidity: { type: Number },
    warningLevel: { type: String, enum: ['none', 'yellow', 'orange', 'red'], default: 'none' },
    forecastData: { type: Array, default: [] },
    observedAt: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    sourceStatus: { type: String, enum: ['available', 'outdated', 'unavailable'], default: 'available' }
  },
  { timestamps: true, collection: 'weatherobservations' }
);

weatherObservationSchema.index({ districtId: 1, observedAt: -1 });

module.exports = mongoose.model('WeatherObservation', weatherObservationSchema);
