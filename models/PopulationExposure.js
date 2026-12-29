// 19. populationexposure – Population exposure estimates e.g. WorldPop (Module F)
// Kept strictly distinct from registered citizen counts and assistance requests
const mongoose = require('mongoose');
const { geoPolygonSchema } = require('./geoSchemas');

const populationExposureSchema = new mongoose.Schema(
  {
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MonitoringArea', required: true },
    source: { type: String, default: 'WorldPop' },
    estimatedPopulation: { type: Number, required: true, min: 0 },
    estimatedAreaSqKm: { type: Number, required: true, min: 0 },
    boundary: { type: geoPolygonSchema, required: true },
    datasetDate: { type: Date, required: true },
    generatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'populationexposure' }
);

module.exports = mongoose.model('PopulationExposure', populationExposureSchema);
