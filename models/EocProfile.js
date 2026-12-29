// 3. eocprofiles – Rescue team information (Module A)
const mongoose = require('mongoose');

const eocProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    designation: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    assignedDistricts: { type: [String], default: [] },
    permissions: { type: [String], default: ['monitor', 'verify', 'dispatch', 'publish'] },
    employeeCode: { type: String, required: true, unique: true, trim: true },
    accountStatus: { type: String, enum: ['active', 'suspended', 'pending_approval'], default: 'active' }
  },
  { timestamps: true, collection: 'eocprofiles' }
);

module.exports = mongoose.model('EocProfile', eocProfileSchema);
