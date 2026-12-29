// 1. users – Account and login details (Module A)
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    mobile: { type: String, required: true, trim: true },
    role: { type: String, enum: ['citizen', 'eoc', 'admin'], default: 'citizen', required: true },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: false }
  },
  { timestamps: true, collection: 'users' }
);

module.exports = mongoose.model('User', userSchema);
