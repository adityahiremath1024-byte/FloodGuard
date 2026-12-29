// 2. citizenprofiles – Citizen personal information (Module A)
const mongoose = require('mongoose');

const citizenProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    dateOfBirth: { type: Date },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    preferredLanguage: { type: String, default: 'English', trim: true },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      relationship: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' }
    },
    locationSharingConsent: { type: Boolean, default: false }
  },
  { timestamps: true, collection: 'citizenprofiles' }
);

citizenProfileSchema.index({ district: 1 });

module.exports = mongoose.model('CitizenProfile', citizenProfileSchema);
