// 12. roadconditions – Flood-affected road information (Module C)
const mongoose = require('mongoose');
const { geoLineStringSchema } = require('./geoSchemas');

const roadConditionSchema = new mongoose.Schema(
  {
    roadName: { type: String, required: true, trim: true },
    roadSegmentId: { type: String, required: true, trim: true },
    geometry: { type: geoLineStringSchema, required: true },
    district: { type: String, required: true, trim: true },
    condition: { type: String, enum: ['open', 'flooded', 'closed', 'uncertain'], default: 'open' },
    verificationStatus: { type: String, enum: ['unverified', 'confirmed'], default: 'confirmed' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastCheckedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, collection: 'roadconditions' }
);

roadConditionSchema.index({ geometry: '2dsphere' });
roadConditionSchema.index({ district: 1, condition: 1 });

module.exports = mongoose.model('RoadCondition', roadConditionSchema);
