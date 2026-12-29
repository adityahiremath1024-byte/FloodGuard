// 7. floodobservations – Satellite flood observations (Module B)
const mongoose = require('mongoose');
const { geoPolygonSchema } = require('./geoSchemas');

const floodObservationSchema = new mongoose.Schema(
  {
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MonitoringArea', required: true },
    source: { type: String, required: true, default: 'Sentinel-1 / Google Earth Engine' },
    satellite: { type: String, default: 'Sentinel-1 SAR' },
    sceneId: { type: String, default: '' },
    thumbnailUrl: { type: String, default: '' },
    tileUrl: { type: String, default: '' },
    geometry: { type: geoPolygonSchema, required: true },
    observationDate: { type: Date, required: true },
    processingDate: { type: Date, required: true },
    floodAreaSqKm: { type: Number, required: true },
    confidence: { type: Number, min: 0, max: 1, default: 0.9 },
    analysisStatus: { type: String, enum: ['completed', 'needs_ground_verification', 'unavailable'], default: 'completed' },
    verificationStatus: { type: String, enum: ['potential_satellite', 'ground_confirmed', 'false_positive'], default: 'potential_satellite' }
  },
  { timestamps: true, collection: 'floodobservations' }
);

floodObservationSchema.index({ geometry: '2dsphere' });

module.exports = mongoose.model('FloodObservation', floodObservationSchema);
