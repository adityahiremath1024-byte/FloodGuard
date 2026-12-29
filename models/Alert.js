// 14. alerts – Alerts published by EOC (Module D)
const mongoose = require('mongoose');
const { geoPolygonSchema } = require('./geoSchemas');

const alertSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    alertType: {
      type: String,
      enum: ['preparedness_guidance', 'safe_resource_update', 'community_update', 'flood_warning', 'road_closure'],
      required: true
    },
    severity: { type: String, enum: ['information', 'advisory', 'warning', 'emergency'], default: 'warning' },
    targetDistricts: { type: [String], default: [] },
    targetArea: { type: geoPolygonSchema, required: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    source: { type: String, default: 'Rescue Team EOC' },
    publicationStatus: { type: String, enum: ['draft', 'published', 'expired'], default: 'published' },
    publishedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true, collection: 'alerts' }
);

alertSchema.index({ targetDistricts: 1, publicationStatus: 1, expiresAt: 1 });

module.exports = mongoose.model('Alert', alertSchema);
