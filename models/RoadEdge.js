// 18. roadedges – Roads connecting intersections for Dijkstra routing (Module E)
const mongoose = require('mongoose');
const { geoLineStringSchema } = require('./geoSchemas');

const roadEdgeSchema = new mongoose.Schema(
  {
    edgeId: { type: String, required: true, unique: true, trim: true },
    roadName: { type: String, required: true, trim: true },
    startNode: { type: mongoose.Schema.Types.ObjectId, ref: 'RoadNode', required: true },
    endNode: { type: mongoose.Schema.Types.ObjectId, ref: 'RoadNode', required: true },
    geometry: { type: geoLineStringSchema, required: true },
    distanceMeters: { type: Number, required: true, min: 1 },
    travelTimeSeconds: { type: Number, required: true, min: 1 },
    elevationMeters: { type: Number, default: 755 },
    riskFactor: { type: Number, default: 0, min: 0 },
    roadConditionId: { type: mongoose.Schema.Types.ObjectId, ref: 'RoadCondition' },
    isBlocked: { type: Boolean, default: false },
    district: { type: String, required: true, trim: true }
  },
  { timestamps: true, collection: 'roadedges' }
);

roadEdgeSchema.index({ geometry: '2dsphere' });
roadEdgeSchema.index({ district: 1, isBlocked: 1 });

module.exports = mongoose.model('RoadEdge', roadEdgeSchema);
