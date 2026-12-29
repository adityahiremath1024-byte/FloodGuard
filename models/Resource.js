// 10. resources – Emergency resources (Module C)
const mongoose = require('mongoose');
const { geoPointSchema } = require('./geoSchemas');

const resourceSchema = new mongoose.Schema(
  {
    resourceName: { type: String, required: true, trim: true },
    resourceType: {
      type: String,
      enum: ['shelter', 'hospital', 'food_distribution', 'drinking_water', 'relief_centre', 'rescue_assistance'],
      required: true
    },
    description: { type: String, trim: true, default: '' },
    location: { type: geoPointSchema, required: true },
    district: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 0 },
    currentOccupancy: { type: Number, default: 0, min: 0 },
    operationalStatus: {
      type: String,
      enum: ['operational', 'full', 'temporarily_closed', 'unavailable'],
      default: 'operational'
    },
    contactNumber: { type: String, required: true, trim: true },
    accessibility: { type: [String], default: [] },
    lastVerifiedAt: { type: Date, default: Date.now },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verificationStatus: { type: String, enum: ['unverified', 'verified', 'stale'], default: 'verified' }
  },
  { timestamps: true, collection: 'resources' }
);

resourceSchema.index({ location: '2dsphere' });
resourceSchema.index({ district: 1, operationalStatus: 1, verificationStatus: 1 });

module.exports = mongoose.model('Resource', resourceSchema);
