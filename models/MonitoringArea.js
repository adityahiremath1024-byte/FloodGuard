// 6. monitoringareas – Areas selected by EOC (Module B)
const mongoose = require('mongoose');
const { geoPolygonSchema } = require('./geoSchemas');

const monitoringAreaSchema = new mongoose.Schema(
  {
    areaName: { type: String, required: true, trim: true },
    districtId: { type: mongoose.Schema.Types.ObjectId, ref: 'District', required: true },
    boundary: { type: geoPolygonSchema, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    monitoringStatus: { type: String, enum: ['active', 'paused', 'archived'], default: 'active' }
  },
  { timestamps: true, collection: 'monitoringareas' }
);

monitoringAreaSchema.index({ boundary: '2dsphere' });

module.exports = mongoose.model('MonitoringArea', monitoringAreaSchema);
