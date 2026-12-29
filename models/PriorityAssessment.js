// 20. priorityassessments – Explainable flood impact prioritisation (Module F)
const mongoose = require('mongoose');

const priorityAssessmentSchema = new mongoose.Schema(
  {
    areaId: { type: mongoose.Schema.Types.ObjectId, ref: 'MonitoringArea', required: true },
    floodExtentFactor: { type: Number, required: true, min: 0, max: 100 },
    rainfallFactor: { type: Number, required: true, min: 0, max: 100 },
    riverFactor: { type: Number, required: true, min: 0, max: 100 },
    populationExposureFactor: { type: Number, required: true, min: 0, max: 100 },
    citizenExposureFactor: { type: Number, required: true, min: 0, max: 100 },
    communityReportFactor: { type: Number, required: true, min: 0, max: 100 },
    resourceAvailabilityFactor: { type: Number, required: true, min: 0, max: 100 },
    priorityScore: { type: Number, required: true, min: 0, max: 100 },
    explanation: { type: String, required: true, trim: true },
    generatedAt: { type: Date, default: Date.now },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true, collection: 'priorityassessments' }
);

priorityAssessmentSchema.index({ priorityScore: -1 });

module.exports = mongoose.model('PriorityAssessment', priorityAssessmentSchema);
