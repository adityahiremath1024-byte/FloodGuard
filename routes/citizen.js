// ========================================================
// FloodGuard - Citizen Portal REST API Routes
// Shared MongoDB database: floodguard
// ========================================================

const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const mongoose = require('mongoose');
const {
  District,
  CitizenProfile,
  CitizenLocation,
  FloodObservation,
  WeatherObservation,
  RiverObservation,
  Resource,
  CommunityReport,
  RoadCondition,
  EmergencyRequest,
  Alert,
  Notification
} = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { calculateEvacuationRoute } = require('../services/dijkstraService');
const { recordAudit } = require('../services/auditService');
const { resolveMonitoringAreaForPoint, emitEocUpdate } = require('../services/socketService');

const router = express.Router();

// Multer setup for file URLs (never store large base64 in MongoDB)
const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads/reports');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `report_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// GET /api/citizen/dashboard?district=Belagavi
router.get('/dashboard', async (req, res) => {
  try {
    const districtName = req.query.district || 'Belagavi';
    const districtDoc = await District.findOne({ districtName: new RegExp(`^${districtName}$`, 'i') });

    const [alerts, weather, rivers, floodObs, resources, roadClosures, reports] = await Promise.all([
      Alert.find({
        publicationStatus: 'published',
        expiresAt: { $gt: new Date() },
        targetDistricts: { $in: [districtName, 'All'] }
      })
        .sort({ publishedAt: -1 })
        .limit(10),
      districtDoc
        ? WeatherObservation.findOne({ districtId: districtDoc._id }).sort({ observedAt: -1 })
        : null,
      RiverObservation.find({ district: new RegExp(`^${districtName}$`, 'i') }).sort({ observedAt: -1 }),
      FloodObservation.find().sort({ observationDate: -1 }).limit(5),
      Resource.find({
        district: new RegExp(`^${districtName}$`, 'i'),
        verificationStatus: 'verified' // Section 2.4: never show unverified resources to citizens
      }).sort({ lastVerifiedAt: -1 }),
      RoadCondition.find({
        district: new RegExp(`^${districtName}$`, 'i'),
        verificationStatus: 'confirmed',
        condition: { $in: ['flooded', 'closed'] }
      }).sort({ lastCheckedAt: -1 }),
      CommunityReport.find({
        district: new RegExp(`^${districtName}$`, 'i'),
        verificationStatus: { $in: ['verified', 'pending'] }
      })
        .sort({ submittedAt: -1 })
        .limit(15)
    ]);

    return res.json({
      district: districtName,
      alerts,
      weather: weather || { sourceStatus: 'unavailable', provider: 'IMD' },
      rivers,
      floodObservations: floodObs,
      resources,
      roadClosures,
      reports
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/resources?district=Belagavi
router.get('/resources', async (req, res) => {
  try {
    const filter = { verificationStatus: 'verified' };
    if (req.query.district) filter.district = new RegExp(`^${req.query.district}$`, 'i');
    if (req.query.type) filter.resourceType = req.query.type;
    if (req.query.status) filter.operationalStatus = req.query.status;

    const resources = await Resource.find(filter).sort({ lastVerifiedAt: -1 });
    return res.json({ resources });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/routes/calculate (and GET /api/citizen/route)
router.post('/routes/calculate', async (req, res) => {
  try {
    const { district = 'Belagavi', lat, lng, dest, mode = 'safest' } = req.body;
    if (!lat || !lng || !dest) {
      return res.status(400).json({ message: 'lat, lng, and dest (verified resource ID) are required.' });
    }
    const result = await calculateEvacuationRoute({
      district,
      originLat: Number(lat),
      originLng: Number(lng),
      destinationResourceId: dest,
      mode
    });
    return res.json(result);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/alerts?district=Belagavi
router.get('/alerts', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.json({ alerts: [] });
    const district = req.query.district || 'Belagavi';
    const alerts = await Alert.find({
      publicationStatus: 'published',
      expiresAt: { $gt: new Date() },
      targetDistricts: { $in: [district, 'All'] }
    }).sort({ publishedAt: -1 });
    return res.json({ alerts });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/route?district=Belagavi&lat=15.8497&lng=74.4977&dest=<resourceId>&mode=safest
router.get('/route', async (req, res) => {
  try {
    const { district = 'Belagavi', lat, lng, dest, mode = 'safest' } = req.query;
    if (!lat || !lng || !dest) {
      return res.status(400).json({ message: 'lat, lng, and dest (verified resource ID) are required.' });
    }

    const result = await calculateEvacuationRoute({
      district,
      originLat: Number(lat),
      originLng: Number(lng),
      destinationResourceId: dest,
      mode
    });

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PUT /api/citizen/profile
router.put('/profile', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const { district, state, preferredLanguage, emergencyContact, locationSharingConsent, latitude, longitude, addressLabel } = req.body;
    const profile = await CitizenProfile.findOneAndUpdate(
      { userId: req.user._id },
      { district, state, preferredLanguage, emergencyContact, locationSharingConsent },
      { new: true }
    );

    if (latitude !== undefined && longitude !== undefined) {
      await CitizenLocation.updateMany(
        { citizenId: req.user._id, locationType: 'registered_home', isActive: true },
        { isActive: false }
      );
      await CitizenLocation.create({
        citizenId: req.user._id,
        locationType: 'registered_home',
        location: { type: 'Point', coordinates: [Number(longitude), Number(latitude)] },
        district: district || profile.district,
        addressLabel: addressLabel || '',
        source: 'profile_update',
        consentGranted: true,
        isActive: true
      });
    }

    await recordAudit({
      actorId: req.user._id,
      action: 'citizen_profile_updated',
      collectionName: 'citizenprofiles',
      recordId: profile?._id,
      req
    });

    const area =
      latitude !== undefined && longitude !== undefined
        ? await resolveMonitoringAreaForPoint(Number(longitude), Number(latitude))
        : null;

    emitEocUpdate({
      eventName: latitude !== undefined ? 'citizen:location-updated' : 'citizen:profile-updated',
      reason: latitude !== undefined ? 'citizen-location-updated' : 'citizen-profile-updated',
      areaId: area?._id,
      district: district || profile?.district || 'Belagavi'
    });

    return res.json({ message: 'Profile updated.', profile });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PUT /api/citizens/location (Save or update registered home location)
router.put('/location', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const { latitude, longitude, district = 'Belagavi', addressLabel = '' } = req.body;
    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: 'latitude and longitude are required.' });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    await CitizenLocation.updateMany(
      { citizenId: req.user._id, locationType: 'registered_home', isActive: true },
      { isActive: false }
    );

    const homeLocation = await CitizenLocation.create({
      citizenId: req.user._id,
      locationType: 'registered_home',
      location: { type: 'Point', coordinates: [lng, lat] },
      district,
      addressLabel,
      source: 'citizen_portal_update',
      consentGranted: true,
      isActive: true
    });

    const area = await resolveMonitoringAreaForPoint(lng, lat);
    emitEocUpdate({
      eventName: 'citizen:location-updated',
      reason: 'citizen-location-updated',
      areaId: area?._id,
      district
    });

    return res.json({ message: 'Registered home location updated.', location: homeLocation });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/citizen/location/share (and /api/citizens/share-location)
router.post(['/location/share', '/share-location'], requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const { latitude, longitude, district = 'Belagavi', consentGranted = true } = req.body;
    if (!consentGranted) {
      await CitizenLocation.updateMany(
        { citizenId: req.user._id, locationType: 'current_shared', isActive: true },
        { isActive: false }
      );
      emitEocUpdate({
        eventName: 'citizen:gps-stopped',
        reason: 'citizen-gps-stopped',
        district
      });
      return res.json({ message: 'Live location sharing disabled.' });
    }

    await CitizenLocation.updateMany(
      { citizenId: req.user._id, locationType: 'current_shared', isActive: true },
      { isActive: false }
    );

    const lat = Number(latitude);
    const lng = Number(longitude);
    const shared = await CitizenLocation.create({
      citizenId: req.user._id,
      locationType: 'current_shared',
      location: { type: 'Point', coordinates: [lng, lat] },
      district,
      source: 'browser_gps',
      consentGranted: true,
      capturedAt: new Date(),
      isActive: true
    });

    const area = await resolveMonitoringAreaForPoint(lng, lat);
    emitEocUpdate({
      eventName: 'citizen:gps-updated',
      reason: 'citizen-gps-updated',
      areaId: area?._id,
      district
    });

    return res.status(201).json({ message: 'Live GPS location shared.', location: shared });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/citizen/reports (and /api/community-reports)
router.post(['/reports', '/community-reports'], requireAuth, requireRole('citizen'), upload.single('photo'), async (req, res) => {
  try {
    const { category, description, district = 'Belagavi', latitude, longitude } = req.body;
    if (!category || !description || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: 'Category, description, latitude, and longitude are required.' });
    }

    const photoUrls = req.file ? [`/uploads/reports/${req.file.filename}`] : [];
    const lat = Number(latitude);
    const lng = Number(longitude);

    const report = await CommunityReport.create({
      citizenId: req.user._id,
      category,
      description,
      district,
      location: { type: 'Point', coordinates: [lng, lat] },
      photoUrls,
      verificationStatus: 'pending',
      submittedAt: new Date()
    });

    const area = await resolveMonitoringAreaForPoint(lng, lat);
    emitEocUpdate({
      eventName: 'report:submitted',
      reason: 'report-submitted',
      areaId: area?._id,
      district
    });

    return res.status(201).json({ message: 'Report submitted for EOC verification.', report });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/reports/mine
router.get('/reports/mine', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const reports = await CommunityReport.find({ citizenId: req.user._id }).sort({ submittedAt: -1 });
    return res.json({ reports });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/citizen/assistance (and /api/emergency-requests)
router.post(['/assistance', '/emergency-requests'], requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const {
      district = 'Belagavi',
      latitude,
      longitude,
      requestType = 'boat_rescue',
      description,
      peopleAffected = 1,
      assistanceRequired = 'Boat rescue',
      priority = 'high'
    } = req.body;

    if (!description || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: 'Description and exact assistance coordinates are required.' });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    const request = await EmergencyRequest.create({
      citizenId: req.user._id,
      location: { type: 'Point', coordinates: [lng, lat] },
      district,
      requestType,
      description,
      peopleAffected: Number(peopleAffected) || 1,
      assistanceRequired,
      priority,
      requestStatus: 'received'
    });

    const area = await resolveMonitoringAreaForPoint(lng, lat);
    emitEocUpdate({
      eventName: 'emergency:created',
      reason: 'emergency-created',
      areaId: area?._id,
      district
    });

    return res.status(201).json({ message: 'Emergency assistance request transmitted to EOC.', request });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/notifications
router.get('/notifications', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id }).sort({ deliveredAt: -1 }).limit(30);
    return res.json({ notifications });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PATCH /api/citizen/notifications/:id/read
router.patch('/notifications/:id/read', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true, readAt: new Date() },
      { new: true }
    );
    if (!notif) return res.status(404).json({ message: 'Notification not found.' });
    return res.json({ notification: notif });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/profile
router.get('/profile', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const [profile, homeLocation, sharedLocation] = await Promise.all([
      CitizenProfile.findOne({ userId: req.user._id }),
      CitizenLocation.findOne({ citizenId: req.user._id, locationType: 'registered_home', isActive: true }).sort({ capturedAt: -1 }),
      CitizenLocation.findOne({ citizenId: req.user._id, locationType: 'current_shared', isActive: true }).sort({ capturedAt: -1 })
    ]);
    return res.json({
      user: { _id: req.user._id, name: req.user.name, email: req.user.email, mobile: req.user.mobile, role: req.user.role },
      profile,
      homeLocation,
      sharedLocation
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/locations
router.get('/locations', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const [homeLocation, sharedLocation] = await Promise.all([
      CitizenLocation.findOne({ citizenId: req.user._id, locationType: 'registered_home', isActive: true }).sort({ capturedAt: -1 }),
      CitizenLocation.findOne({ citizenId: req.user._id, locationType: 'current_shared', isActive: true }).sort({ capturedAt: -1 })
    ]);
    return res.json({ homeLocation, sharedLocation });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PUT /api/citizen/locations (update registered home location)
router.put('/locations', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const { latitude, longitude, district = 'Belagavi', addressLabel = '' } = req.body;
    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ message: 'latitude and longitude are required.' });
    }
    const lat = Number(latitude);
    const lng = Number(longitude);
    await CitizenLocation.updateMany(
      { citizenId: req.user._id, locationType: 'registered_home', isActive: true },
      { isActive: false }
    );
    const homeLocation = await CitizenLocation.create({
      citizenId: req.user._id,
      locationType: 'registered_home',
      location: { type: 'Point', coordinates: [lng, lat] },
      district,
      addressLabel,
      source: 'citizen_portal_update',
      consentGranted: true,
      isActive: true
    });
    const area = await resolveMonitoringAreaForPoint(lng, lat);
    emitEocUpdate({ eventName: 'citizen:location-updated', reason: 'citizen-location-updated', areaId: area?._id, district });
    return res.json({ message: 'Registered home location updated.', location: homeLocation });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// DELETE /api/citizen/share-location (stop GPS sharing without erasing registered_home)
router.delete('/share-location', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    await CitizenLocation.updateMany(
      { citizenId: req.user._id, locationType: 'current_shared', isActive: true },
      { isActive: false }
    );
    emitEocUpdate({ eventName: 'citizen:gps-stopped', reason: 'citizen-gps-stopped', district: req.query.district || 'Belagavi' });
    return res.json({ message: 'Live location sharing stopped. Registered home location preserved.' });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/resources/nearby
router.get('/resources/nearby', async (req, res) => {
  try {
    const filter = { verificationStatus: 'verified', operationalStatus: { $in: ['operational', 'full'] } };
    if (req.query.district) filter.district = new RegExp(`^${req.query.district}$`, 'i');
    const resources = await Resource.find(filter).sort({ lastVerifiedAt: -1 }).limit(25);
    return res.json({ resources });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/flood-summary & /api/citizen/flood-observations
router.get(['/flood-summary', '/flood-observations'], async (req, res) => {
  try {
    const districtName = req.query.district || 'Belagavi';
    const districtDoc = await District.findOne({ districtName: new RegExp(`^${districtName}$`, 'i') });
    const [floodObservations, weather, rivers] = await Promise.all([
      FloodObservation.find().sort({ observationDate: -1 }).limit(5),
      districtDoc ? WeatherObservation.findOne({ districtId: districtDoc._id }).sort({ observedAt: -1 }) : null,
      RiverObservation.find({ district: new RegExp(`^${districtName}$`, 'i') }).sort({ observedAt: -1 })
    ]);
    return res.json({ district: districtName, floodObservations, weather, rivers });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/weather
router.get('/weather', async (req, res) => {
  try {
    const districtName = req.query.district || 'Belagavi';
    const districtDoc = await District.findOne({ districtName: new RegExp(`^${districtName}$`, 'i') });
    const weather = districtDoc
      ? await WeatherObservation.findOne({ districtId: districtDoc._id }).sort({ observedAt: -1 })
      : null;
    return res.json({ district: districtName, weather: weather || { sourceStatus: 'unavailable', provider: 'IMD' } });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/recent-updates
router.get('/recent-updates', async (req, res) => {
  try {
    const district = req.query.district || 'Belagavi';
    const [alerts, reports] = await Promise.all([
      Alert.find({ publicationStatus: 'published', targetDistricts: { $in: [district, 'All'] } }).sort({ publishedAt: -1 }).limit(8),
      CommunityReport.find({ district: new RegExp(`^${district}$`, 'i'), verificationStatus: 'verified' }).sort({ reviewedAt: -1 }).limit(8)
    ]);
    return res.json({ alerts, verifiedReports: reports });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/map
router.get('/map', async (req, res) => {
  try {
    const districtName = req.query.district || 'Belagavi';
    if (mongoose.connection.readyState !== 1) {
      return res.json({ district: districtName, floodObservations: [], weather: { sourceStatus: 'unavailable', provider: 'IMD' }, roadClosures: [], reports: [], resources: [] });
    }
    const districtDoc = await District.findOne({ districtName: new RegExp(`^${districtName}$`, 'i') });
    const [floodObservations, weather, roadClosures, reports, resources] = await Promise.all([
      FloodObservation.find().sort({ observationDate: -1 }).limit(5),
      districtDoc ? WeatherObservation.findOne({ districtId: districtDoc._id }).sort({ observedAt: -1 }) : null,
      RoadCondition.find({ district: new RegExp(`^${districtName}$`, 'i') }).sort({ lastCheckedAt: -1 }),
      CommunityReport.find({ district: new RegExp(`^${districtName}$`, 'i'), verificationStatus: { $in: ['verified', 'pending'] } }).sort({ submittedAt: -1 }).limit(25),
      Resource.find({ district: new RegExp(`^${districtName}$`, 'i'), verificationStatus: 'verified' }).sort({ lastVerifiedAt: -1 })
    ]);
    return res.json({ district: districtName, floodObservations, weather, roadClosures, reports, resources });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/routes/destinations
router.get('/routes/destinations', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) return res.json({ destinations: [] });
    const filter = { verificationStatus: 'verified', operationalStatus: 'operational' };
    if (req.query.district) filter.district = new RegExp(`^${req.query.district}$`, 'i');
    const destinations = await Resource.find(filter).sort({ lastVerifiedAt: -1 });
    return res.json({ destinations });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/citizen/routes/recalculate (also supports /routes/calculate)
router.post('/routes/recalculate', async (req, res) => {
  try {
    const { district = 'Belagavi', lat, lng, dest, mode = 'safest' } = req.body;
    if (!lat || !lng || !dest) {
      return res.status(400).json({ message: 'lat, lng, and dest (verified resource ID) are required.' });
    }
    const result = await calculateEvacuationRoute({
      district,
      originLat: Number(lat),
      originLng: Number(lng),
      destinationResourceId: dest,
      mode
    });
    return res.json({ ...result, recalculatedAt: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/emergency-requests & /:id
router.get('/emergency-requests', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const requests = await EmergencyRequest.find({ citizenId: req.user._id }).sort({ createdAt: -1 });
    return res.json({ requests });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get('/emergency-requests/:id', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const request = await EmergencyRequest.findOne({ _id: req.params.id, citizenId: req.user._id });
    if (!request) return res.status(404).json({ message: 'Emergency request not found.' });
    return res.json({ request });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/reports & /:id
router.get('/reports', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const reports = await CommunityReport.find({ citizenId: req.user._id }).sort({ submittedAt: -1 });
    return res.json({ reports });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

router.get('/reports/:id', requireAuth, requireRole('citizen'), async (req, res) => {
  try {
    const report = await CommunityReport.findOne({ _id: req.params.id, citizenId: req.user._id });
    if (!report) return res.status(404).json({ message: 'Report not found.' });
    return res.json({ report });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/citizen/preparedness
router.get('/preparedness', async (req, res) => {
  try {
    const district = req.query.district || 'Belagavi';
    const eocGuidance = mongoose.connection.readyState === 1
      ? await Alert.find({
          publicationStatus: 'published',
          alertType: 'preparedness_guidance',
          targetDistricts: { $in: [district, 'All'] }
        }).sort({ publishedAt: -1 }).limit(10)
      : [];

    return res.json({
      phases: {
        before: [
          'Keep emergency kit ready (torch, power bank, drinking water, first aid, waterproof documents).',
          'Save your accurate home location in FloodGuard Profile so EOC knows your district.',
          'Identify the nearest verified relief shelter and high-ground evacuation routes in advance.'
        ],
        during: [
          'Move to higher ground immediately if water rises; avoid walking or driving through moving floodwater.',
          'Switch off main electrical supply and gas valves before evacuating.',
          'Use FloodGuard Maps & Evacuation for confirmed road closures and operational shelters.'
        ],
        after: [
          'Wait for official EOC clearance before returning to low-lying homes.',
          'Boil or disinfect drinking water and avoid downed power lines or damaged structures.',
          'Report damaged roads or infrastructure via FloodGuard Emergency & Community.'
        ]
      },
      eocPublishedGuidance: eocGuidance
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
