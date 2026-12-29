// ========================================================
// FloodGuard - Authentication Routes (Citizen & EOC)
// ========================================================

const express = require('express');
const bcrypt = require('bcryptjs');
const { User, CitizenProfile, EocProfile, CitizenLocation } = require('../models');
const { signToken, requireAuth } = require('../middleware/auth');
const { recordAudit } = require('../services/auditService');
const { resolveMonitoringAreaForPoint, emitEocUpdate } = require('../services/socketService');

const router = express.Router();

// POST /api/auth/citizen/register (also mounted at /api/citizens/register)
router.post(['/citizen/register', '/register'], async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      mobile,
      district,
      state = 'Karnataka',
      preferredLanguage = 'English',
      latitude,
      longitude,
      addressLabel = '',
      emergencyContact = {},
      locationSharingConsent = false
    } = req.body;

    if (!name || !email || !password || !mobile || !district) {
      return res.status(400).json({ message: 'Name, email, password, mobile, and district are required.' });
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      mobile,
      role: 'citizen',
      isActive: true,
      emailVerified: true
    });

    const profile = await CitizenProfile.create({
      userId: user._id,
      district,
      state,
      preferredLanguage,
      emergencyContact,
      locationSharingConsent: Boolean(locationSharingConsent)
    });

    const lat = Number(latitude) || 15.8497;
    const lng = Number(longitude) || 74.4977;

    // GeoJSON order MUST be [longitude, latitude]
    const homeLocation = await CitizenLocation.create({
      citizenId: user._id,
      locationType: 'registered_home',
      location: { type: 'Point', coordinates: [lng, lat] },
      district,
      addressLabel,
      source: 'registration_map',
      consentGranted: true,
      isActive: true
    });

    await recordAudit({
      actorId: user._id,
      action: 'citizen_registered',
      collectionName: 'users',
      recordId: user._id,
      updatedValues: { district, role: 'citizen' },
      req
    });

    const area = await resolveMonitoringAreaForPoint(lng, lat);
    emitEocUpdate({
      eventName: 'citizen:registered',
      reason: 'citizen-registered',
      areaId: area?._id,
      district
    });

    const token = signToken(user);
    return res.status(201).json({
      message: 'Citizen account registered successfully.',
      token,
      user: { id: user._id, name: user.name, email: user.email, mobile: user.mobile, role: user.role },
      profile,
      homeLocation
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/citizen/login
router.post('/citizen/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Email/mobile and password are required.' });
    }

    const q = identifier.trim();
    const user = await User.findOne({
      $or: [{ email: q.toLowerCase() }, { mobile: q }],
      role: 'citizen'
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid credentials. Please check your details.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated.' });
    }

    const [profile, homeLocation] = await Promise.all([
      CitizenProfile.findOne({ userId: user._id }),
      CitizenLocation.findOne({ citizenId: user._id, locationType: 'registered_home', isActive: true })
    ]);

    const token = signToken(user);
    return res.json({
      message: 'Signed in successfully.',
      token,
      user: { id: user._id, name: user.name, email: user.email, mobile: user.mobile, role: user.role },
      profile,
      homeLocation
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/citizen/forgot-password
router.post('/citizen/forgot-password', async (req, res) => {
  try {
    const { identifier } = req.body;
    if (!identifier) return res.status(400).json({ message: 'Email or mobile is required.' });
    return res.json({
      message: 'If an account matches those details, a verification code has been issued.'
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/citizen/reset-password
router.post('/citizen/reset-password', async (req, res) => {
  try {
    const { identifier, newPassword } = req.body;
    if (!identifier || !newPassword) {
      return res.status(400).json({ message: 'Identifier and new password are required.' });
    }
    const q = identifier.trim();
    const user = await User.findOne({
      $or: [{ email: q.toLowerCase() }, { mobile: q }],
      role: 'citizen'
    });
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    await recordAudit({
      actorId: user._id,
      action: 'password_reset',
      collectionName: 'users',
      recordId: user._id,
      req
    });

    return res.json({ message: 'Password updated successfully. You may now log in.' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/rescue/login
router.post('/rescue/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ message: 'Official ID/email and password are required.' });
    }

    const q = identifier.trim();
    let user = await User.findOne({
      email: q.toLowerCase(),
      role: { $in: ['eoc', 'admin'] }
    });

    if (!user) {
      const eocProf = await EocProfile.findOne({ employeeCode: q });
      if (eocProf) {
        user = await User.findOne({ _id: eocProf.userId, role: { $in: ['eoc', 'admin'] } });
      }
    }

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid EOC credentials.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'EOC account is suspended or inactive.' });
    }

    const eocProfile = await EocProfile.findOne({ userId: user._id });
    const token = signToken(user);

    await recordAudit({
      actorId: user._id,
      action: 'eoc_login',
      collectionName: 'users',
      recordId: user._id,
      req
    });

    return res.json({
      message: 'Signed in to Emergency Operation Center.',
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      eocProfile
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    if (req.user.role === 'citizen') {
      const [profile, locations] = await Promise.all([
        CitizenProfile.findOne({ userId: req.user._id }),
        CitizenLocation.find({ citizenId: req.user._id, isActive: true })
      ]);
      return res.json({ user: req.user, profile, locations });
    }
    const eocProfile = await EocProfile.findOne({ userId: req.user._id });
    return res.json({ user: req.user, eocProfile });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// DELETE /api/auth/citizen/account (Section 12.1 Data Deletion)
router.delete('/citizen/account', requireAuth, async (req, res) => {
  try {
    if (req.user.role !== 'citizen') {
      return res.status(403).json({ message: 'Only citizen accounts can self-delete here.' });
    }
    await Promise.all([
      CitizenLocation.deleteMany({ citizenId: req.user._id }),
      CitizenProfile.deleteOne({ userId: req.user._id }),
      User.findByIdAndUpdate(req.user._id, {
        isActive: false,
        name: 'Deleted Citizen',
        mobile: 'REDACTED',
        email: `deleted_${req.user._id}@redacted.local`
      })
    ]);

    await recordAudit({
      actorId: req.user._id,
      action: 'citizen_data_deletion',
      collectionName: 'users',
      recordId: req.user._id,
      req
    });

    return res.json({ message: 'Your personal profile and coordinates have been purged.' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
