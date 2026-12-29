// 11. communityreports – Citizen flood reports (Module C)
const mongoose = require('mongoose');
const { geoPointSchema } = require('./geoSchemas');

const communityReportSchema = new mongoose.Schema(
  {
    citizenId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    category: {
      type: String,
      enum: ['road_flooding', 'waterlogging', 'rising_water_level', 'damaged_infrastructure', 'other'],
      required: true
    },
    description: { type: String, required: true, trim: true },
    location: { type: geoPointSchema, required: true },
    district: { type: String, required: true, trim: true },
    photoUrls: { type: [String], default: [] }, // File URLs only, never large base64
    submittedAt: { type: Date, default: Date.now },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected', 'needs_more_information'],
      default: 'pending'
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    verificationNotes: { type: String, trim: true, default: '' }
  },
  { timestamps: true, collection: 'communityreports' }
);

communityReportSchema.index({ location: '2dsphere' });
communityReportSchema.index({ district: 1, verificationStatus: 1 });

module.exports = mongoose.model('CommunityReport', communityReportSchema);
