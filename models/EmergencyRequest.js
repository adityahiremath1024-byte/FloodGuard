// 13. emergencyrequests – Emergency assistance requests (Module D)
// Assistance location is stored here separately from registered_home and current_shared
const mongoose = require('mongoose');
const { geoPointSchema } = require('./geoSchemas');

const emergencyRequestSchema = new mongoose.Schema(
  {
    citizenId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    location: { type: geoPointSchema, required: true },
    district: { type: String, required: true, trim: true },
    requestType: { type: String, default: 'boat_rescue', trim: true },
    description: { type: String, required: true, trim: true },
    peopleAffected: { type: Number, default: 1, min: 1 },
    assistanceRequired: { type: String, trim: true, default: 'Boat evacuation' },
    priority: { type: String, enum: ['low', 'moderate', 'high', 'critical'], default: 'high' },
    requestStatus: {
      type: String,
      enum: ['received', 'acknowledged', 'assigned', 'in_progress', 'resolved', 'cancelled'],
      default: 'received'
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date }
  },
  { timestamps: true, collection: 'emergencyrequests' }
);

emergencyRequestSchema.index({ location: '2dsphere' });
emergencyRequestSchema.index({ district: 1, requestStatus: 1 });

module.exports = mongoose.model('EmergencyRequest', emergencyRequestSchema);
