// 4. citizenlocations – Geographical locations (Module A)
// Distinguishes registered_home vs current_shared (emergency locations live in emergencyrequests)
const mongoose = require('mongoose');
const { geoPointSchema } = require('./geoSchemas');

const citizenLocationSchema = new mongoose.Schema(
  {
    citizenId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    locationType: { type: String, enum: ['registered_home', 'current_shared'], required: true },
    location: { type: geoPointSchema, required: true },
    district: { type: String, required: true, trim: true },
    addressLabel: { type: String, trim: true, default: '' },
    source: { type: String, default: 'registration_map' },
    consentGranted: { type: Boolean, default: true },
    capturedAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true, collection: 'citizenlocations' }
);

citizenLocationSchema.index({ location: '2dsphere' });
citizenLocationSchema.index({ citizenId: 1, locationType: 1, isActive: 1 });

module.exports = mongoose.model('CitizenLocation', citizenLocationSchema);
