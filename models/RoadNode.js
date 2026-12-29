// 17. roadnodes – Road intersections for Dijkstra routing (Module E)
const mongoose = require('mongoose');
const { geoPointSchema } = require('./geoSchemas');

const roadNodeSchema = new mongoose.Schema(
  {
    nodeId: { type: String, required: true, unique: true, trim: true },
    label: { type: String, trim: true, default: '' },
    location: { type: geoPointSchema, required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    elevationMeters: { type: Number, default: 750 },
    district: { type: String, required: true, trim: true }
  },
  { timestamps: true, collection: 'roadnodes' }
);

roadNodeSchema.index({ location: '2dsphere' });
roadNodeSchema.index({ district: 1 });

module.exports = mongoose.model('RoadNode', roadNodeSchema);
