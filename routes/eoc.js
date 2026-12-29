// ========================================================
// FloodGuard - EOC Control Centre REST API Routes
// Protected by JWT + Role-Based Access Control (eoc / admin)
// ========================================================

const express = require('express');
const bcrypt = require('bcryptjs');
const {
  User,
  CitizenProfile,
  EocProfile,
  CitizenLocation,
  District,
  MonitoringArea,
  FloodObservation,
  WeatherObservation,
  RiverObservation,
  Resource,
  CommunityReport,
  RoadCondition,
  RoadEdge,
  EmergencyRequest,
  Alert,
  Notification,
  ContactLog,
  PopulationExposure,
  PriorityAssessment,
  AuditLog
} = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { recordAudit } = require('../services/auditService');
const { getDashboardSummary, getDashboardMap, getDashboardActivity } = require('../services/eocDashboardService');
const { emitEocUpdate, emitPublicUpdate } = require('../services/socketService');
const { searchSatelliteScenes, fetchPlanetThumbnail, fetchPlanetTile } = require('../services/planetService');
const { getGeeStatus, runSentinel1GeeAnalysis } = require('../services/geeService');

const router = express.Router();

// Publicly readable backend proxies for Planet satellite thumbnails & XYZ tiles (keeps PLANET_API_KEY on server)
router.get('/satellite/thumbnail/:itemType/:sceneId', async (req, res) => {
  try {
    const { itemType, sceneId } = req.params;
    const { buf, contentType } = await fetchPlanetThumbnail(itemType, sceneId);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(buf);
  } catch (err) {
    return res.status(404).json({ message: err.message || 'Satellite thumbnail unavailable.' });
  }
});

router.get('/satellite/tiles/:itemType/:sceneId/:z/:x/:y.png', async (req, res) => {
  try {
    const { itemType, sceneId, z, x, y } = req.params;
    const { buf, contentType } = await fetchPlanetTile(itemType, sceneId, z, x, y);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.send(buf);
  } catch (err) {
    return res.status(404).end();
  }
});

// All remaining EOC routes require authenticated 'eoc' or 'admin' user
router.use(requireAuth, requireRole('eoc', 'admin'));

// GET /api/eoc/dashboard/summary?district=Belagavi&areaId=...
router.get('/dashboard/summary', async (req, res) => {
  try {
    const data = await getDashboardSummary({ district: req.query.district, areaId: req.query.areaId });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/dashboard/map?district=Belagavi&areaId=...
router.get('/dashboard/map', async (req, res) => {
  try {
    const data = await getDashboardMap({ district: req.query.district, areaId: req.query.areaId });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/dashboard/activity?district=Belagavi
router.get('/dashboard/activity', async (req, res) => {
  try {
    const data = await getDashboardActivity({ district: req.query.district });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/monitoring-areas
router.get('/monitoring-areas', async (req, res) => {
  try {
    const filter = {};
    if (req.query.district) {
      const dist = await District.findOne({ districtName: new RegExp(`^${req.query.district}$`, 'i') });
      if (dist) filter.districtId = dist._id;
    }
    const areas = await MonitoringArea.find(filter).populate('districtId', 'districtName state').sort({ createdAt: -1 });
    return res.json({ areas });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/monitoring-areas/:id
router.get('/monitoring-areas/:id', async (req, res) => {
  try {
    const area = await MonitoringArea.findById(req.params.id).populate('districtId', 'districtName state');
    if (!area) return res.status(404).json({ message: 'Monitoring area not found.' });
    return res.json({ area });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/overview?district=Belagavi
router.get('/overview', async (req, res) => {
  try {
    const district = req.query.district || 'Belagavi';
    const floodObs = await FloodObservation.find().sort({ observationDate: -1 }).limit(5);

    // Distinct measurements (Section 5.1): registered citizens vs overlapping flood zone vs active requests
    const [
      registeredCitizensCount,
      activeRequestsCount,
      pendingReportsCount,
      resourcesNeedingAttention,
      latestAlerts,
      activeClosuresCount
    ] = await Promise.all([
      CitizenLocation.countDocuments({ district: new RegExp(`^${district}$`, 'i'), locationType: 'registered_home', isActive: true }),
      EmergencyRequest.countDocuments({ district: new RegExp(`^${district}$`, 'i'), requestStatus: { $nin: ['resolved', 'cancelled'] } }),
      CommunityReport.countDocuments({ district: new RegExp(`^${district}$`, 'i'), verificationStatus: 'pending' }),
      Resource.countDocuments({ district: new RegExp(`^${district}$`, 'i'), operationalStatus: { $in: ['full', 'temporarily_closed', 'unavailable'] } }),
      Alert.find({ publicationStatus: 'published' }).sort({ publishedAt: -1 }).limit(5),
      RoadCondition.countDocuments({ district: new RegExp(`^${district}$`, 'i'), condition: { $in: ['flooded', 'closed'] } })
    ]);

    let overlappingFloodCount = 0;
    if (floodObs.length > 0 && floodObs[0].geometry) {
      overlappingFloodCount = await CitizenLocation.countDocuments({
        locationType: 'registered_home',
        isActive: true,
        location: { $geoWithin: { $geometry: floodObs[0].geometry } }
      });
    }

    return res.json({
      district,
      counts: {
        registeredCitizens: registeredCitizensCount,
        overlappingFloodLocations: overlappingFloodCount,
        activeAssistanceRequests: activeRequestsCount,
        pendingReports: pendingReportsCount,
        resourcesNeedingAttention,
        activeRoadClosures: activeClosuresCount
      },
      latestAlerts
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/monitoring?district=Belagavi
router.get('/monitoring', async (req, res) => {
  try {
    const districtName = req.query.district || 'Belagavi';
    const district = await District.findOne({ districtName: new RegExp(`^${districtName}$`, 'i') });
    const [areas, floodObservations, weather, rivers, popExposure, priorities] = await Promise.all([
      district ? MonitoringArea.find({ districtId: district._id }) : MonitoringArea.find(),
      FloodObservation.find().sort({ observationDate: -1 }).limit(10),
      district ? WeatherObservation.findOne({ districtId: district._id }).sort({ observedAt: -1 }) : null,
      RiverObservation.find({ district: new RegExp(`^${districtName}$`, 'i') }).sort({ observedAt: -1 }),
      PopulationExposure.find().sort({ generatedAt: -1 }).limit(5),
      PriorityAssessment.find().sort({ priorityScore: -1 }).limit(5)
    ]);

    return res.json({
      district,
      monitoringAreas: areas,
      floodObservations,
      weather: weather || { sourceStatus: 'unavailable', provider: 'IMD' },
      rivers,
      populationExposure: popExposure,
      priorityAssessments: priorities
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/monitoring/areas (Save custom drawn AOI boundary)
router.post('/monitoring/areas', async (req, res) => {
  try {
    const { areaName, districtId, boundary } = req.body;
    if (!areaName || !boundary) {
      return res.status(400).json({ message: 'areaName and GeoJSON boundary are required.' });
    }
    let targetDistrictId = districtId;
    if (!targetDistrictId) {
      const firstDist = await District.findOne();
      targetDistrictId = firstDist?._id;
    }

    const area = await MonitoringArea.create({
      areaName,
      districtId: targetDistrictId,
      boundary,
      createdBy: req.user._id,
      monitoringStatus: 'active'
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'created_monitoring_area',
      collectionName: 'monitoringareas',
      recordId: area._id,
      updatedValues: { areaName },
      req
    });

    return res.status(201).json({ area });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/monitoring/start (Start geographical monitoring for district/AOI)
router.post('/monitoring/start', async (req, res) => {
  try {
    const { district = 'Belagavi', areaId, areaName, boundary } = req.body;
    const distDoc = await District.findOne({ districtName: new RegExp(`^${district}$`, 'i') });

    let area = areaId ? await MonitoringArea.findById(areaId) : null;
    if (!area && boundary && distDoc) {
      area = await MonitoringArea.create({
        areaName: areaName || `${district} Custom AOI`,
        districtId: distDoc._id,
        boundary,
        createdBy: req.user._id,
        monitoringStatus: 'active'
      });
    } else if (area) {
      area.monitoringStatus = 'active';
      await area.save();
    }

    await recordAudit({
      actorId: req.user._id,
      action: 'started_geographical_monitoring',
      collectionName: 'monitoringareas',
      recordId: area?._id,
      updatedValues: { district, areaName: area?.areaName || district },
      req
    });

    emitEocUpdate({
      eventName: 'dashboard:refresh',
      reason: 'monitoring-started',
      areaId: area?._id,
      district
    });

    return res.json({ status: 'active', area });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/monitoring/stop
router.post('/monitoring/stop', async (req, res) => {
  try {
    const { areaId, district = 'Belagavi' } = req.body;
    let area = null;
    if (areaId) {
      area = await MonitoringArea.findByIdAndUpdate(areaId, { monitoringStatus: 'paused' }, { new: true });
    }
    await recordAudit({
      actorId: req.user._id,
      action: 'stopped_geographical_monitoring',
      collectionName: 'monitoringareas',
      recordId: area?._id,
      updatedValues: { district, monitoringStatus: 'paused' },
      req
    });
    return res.json({ status: 'paused', area });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/monitoring/history
router.get('/monitoring/history', async (_req, res) => {
  try {
    const [areas, observations] = await Promise.all([
      MonitoringArea.find().populate('districtId', 'districtName').sort({ createdAt: -1 }).limit(15),
      FloodObservation.find().populate('areaId', 'areaName').sort({ processingDate: -1 }).limit(15)
    ]);
    return res.json({ areas, observations });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/satellite/search (Planet Data API + Sentinel-1 GRD discovery)
router.post('/satellite/search', async (req, res) => {
  try {
    const { district = 'Belagavi', areaId, startDate, endDate, geometry } = req.body;
    let targetGeometry = geometry;
    if (!targetGeometry && areaId) {
      const area = await MonitoringArea.findById(areaId).lean();
      targetGeometry = area?.boundary;
    }
    if (!targetGeometry) {
      const dist = await District.findOne({ districtName: new RegExp(`^${district}$`, 'i') }).lean();
      targetGeometry = dist?.boundary;
    }

    const result = await searchSatelliteScenes({
      geometry: targetGeometry,
      startDate: startDate || new Date(Date.now() - 30 * 86400 * 1000).toISOString(),
      endDate: endDate || new Date().toISOString()
    });

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/satellite/status (Check Google Earth Engine configuration status)
router.get('/satellite/status', (_req, res) => {
  return res.json(getGeeStatus());
});

// POST /api/eoc/satellite/publish (Publish selected satellite scene / observation to Citizens)
router.post('/satellite/publish', async (req, res) => {
  try {
    const {
      district = 'Belagavi',
      areaId,
      sceneId,
      satellite = 'PlanetScope / Sentinel-1',
      itemType = 'PSScene',
      acquiredAt,
      geometry,
      thumbnailUrl
    } = req.body;

    if (!sceneId || !geometry) {
      return res.status(400).json({ message: 'sceneId and geometry are required to publish a satellite observation.' });
    }

    let area = areaId ? await MonitoringArea.findById(areaId) : null;
    if (!area) {
      const dist = await District.findOne({ districtName: new RegExp(`^${district}$`, 'i') });
      area = dist ? await MonitoringArea.findOne({ districtId: dist._id }) : null;
    }
    if (!area) {
      return res.status(404).json({ message: 'Monitoring area not found for this district.' });
    }

    const proxyThumb = thumbnailUrl || `/api/eoc/satellite/thumbnail/${encodeURIComponent(itemType)}/${encodeURIComponent(sceneId)}`;

    const observation = await FloodObservation.create({
      areaId: area._id,
      source: `Planet Data API (${sceneId})`,
      satellite,
      sceneId,
      thumbnailUrl: proxyThumb,
      geometry,
      observationDate: acquiredAt ? new Date(acquiredAt) : new Date(),
      processingDate: new Date(),
      floodAreaSqKm: 0,
      confidence: 0.85,
      analysisStatus: 'needs_ground_verification',
      verificationStatus: 'potential_satellite'
    });

    const profiles = await CitizenProfile.find({ district: new RegExp(`^${district}$`, 'i') }).select('userId');
    if (profiles.length > 0) {
      await Notification.insertMany(
        profiles.map((p) => ({
          userId: p.userId,
          title: `Satellite Observation Published (${district})`,
          message: `EOC published satellite scene ${sceneId} (${satellite}) for ${district}. View overlay on Maps & Evacuation.`,
          notificationType: 'flood_warning',
          isRead: false,
          deliveredAt: new Date()
        }))
      );
    }

    await recordAudit({
      actorId: req.user._id,
      action: 'published_satellite_observation',
      collectionName: 'floodobservations',
      recordId: observation._id,
      updatedValues: { sceneId, district },
      req
    });

    emitEocUpdate({
      eventName: 'flood:observation-published',
      reason: 'satellite-observation-published',
      areaId: area._id,
      district
    });
    emitPublicUpdate({
      eventName: 'flood:observation-published',
      district,
      payload: { observationId: observation._id, sceneId, thumbnailUrl: proxyThumb }
    });
    emitPublicUpdate({
      eventName: 'notification:new',
      district,
      payload: { title: `Satellite Observation Published (${district})` }
    });

    return res.status(201).json({
      message: `Satellite scene ${sceneId} published to ${district} citizens.`,
      observation
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/satellite/analyze (Real COPERNICUS/S1_GRD via Google Earth Engine -> floodobservations)
router.post('/satellite/analyze', async (req, res) => {
  try {
    const {
      district = 'Belagavi',
      areaId,
      preStart,
      preEnd,
      postStart,
      postEnd,
      boundary
    } = req.body;

    const geeStatus = getGeeStatus();
    if (!geeStatus.configured) {
      return res.status(503).json({
        status: 'configuration_required',
        message: 'Satellite analysis unavailable — Earth Engine credentials are not configured.',
        gee: geeStatus
      });
    }

    let area = areaId ? await MonitoringArea.findById(areaId) : null;
    if (!area) {
      const dist = await District.findOne({ districtName: new RegExp(`^${district}$`, 'i') });
      area = dist ? await MonitoringArea.findOne({ districtId: dist._id }) : null;
    }
    if (!area) {
      return res.status(404).json({ message: 'Monitoring area not found. Please start monitoring on an AOI first.' });
    }

    const now = new Date();
    const result = await runSentinel1GeeAnalysis({
      geometry: boundary || area.boundary,
      preStart: preStart || new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10),
      preEnd: preEnd || new Date(now.getTime() - 10 * 86400000).toISOString().slice(0, 10),
      postStart: postStart || new Date(now.getTime() - 10 * 86400000).toISOString().slice(0, 10),
      postEnd: postEnd || now.toISOString().slice(0, 10)
    });

    if (!result.available) {
      return res.status(404).json(result);
    }

    const observation = await FloodObservation.create({
      areaId: area._id,
      source: result.source,
      satellite: 'Sentinel-1 GRD (VV)',
      geometry: boundary || area.boundary,
      observationDate: new Date(postEnd || now),
      processingDate: new Date(result.processedAt),
      floodAreaSqKm: result.floodAreaSqKm,
      confidence: 0.85,
      analysisStatus: 'completed',
      verificationStatus: 'potential_satellite'
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'analyzed_satellite_flood_extent',
      collectionName: 'floodobservations',
      recordId: observation._id,
      updatedValues: { source: observation.source, floodAreaSqKm: observation.floodAreaSqKm },
      req
    });

    emitEocUpdate({
      eventName: 'flood:observation-published',
      reason: 'flood-observation-published',
      areaId: area._id,
      district
    });

    return res.status(201).json({
      observation,
      rawSarTileUrl: result.rawSarTileUrl,
      floodExtentTileUrl: result.floodExtentTileUrl,
      algorithmSettings: result.algorithmSettings,
      label: result.label
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/citizens/search?q=...&district=...
router.get('/citizens/search', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const district = (req.query.district || '').trim();
    const userFilter = { role: 'citizen', isActive: true };
    if (q) {
      const rx = new RegExp(q, 'i');
      userFilter.$or = [{ name: rx }, { email: rx }, { mobile: rx }];
    }
    const users = await User.find(userFilter).select('_id name email mobile createdAt isActive').limit(100).lean();
    const userIds = users.map((u) => u._id);

    const profileFilter = { userId: { $in: userIds } };
    if (district) profileFilter.district = new RegExp(`^${district}$`, 'i');

    const [profiles, locations] = await Promise.all([
      CitizenProfile.find(profileFilter).lean(),
      CitizenLocation.find({ citizenId: { $in: userIds }, isActive: true }).lean()
    ]);

    const profMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
    const locMap = new Map();
    locations.forEach((l) => {
      const cid = l.citizenId.toString();
      if (!locMap.has(cid)) locMap.set(cid, {});
      locMap.get(cid)[l.locationType] = l;
    });

    const results = users
      .filter((u) => !district || profMap.has(u._id.toString()))
      .map((u) => {
        const cid = u._id.toString();
        const prof = profMap.get(cid);
        const locs = locMap.get(cid) || {};
        return {
          citizenId: cid,
          name: u.name,
          email: u.email,
          mobile: u.mobile,
          district: prof?.district || 'Belagavi',
          createdAt: u.createdAt,
          status: u.isActive ? 'Active' : 'Inactive',
          registeredLocation: locs.registered_home || null,
          sharedLocation: locs.current_shared || null
        };
      });

    return res.json({ citizens: results });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/citizens/exposure/:areaId
router.get('/citizens/exposure/:areaId', async (req, res) => {
  try {
    const area = await MonitoringArea.findById(req.params.areaId).populate('districtId', 'districtName').lean();
    if (!area) return res.status(404).json({ message: 'Monitoring area not found.' });

    const [homeLocs, sharedLocs, floodObs, requests] = await Promise.all([
      CitizenLocation.find({
        locationType: 'registered_home',
        isActive: true,
        location: { $geoWithin: { $geometry: area.boundary } }
      })
        .populate('citizenId', 'name mobile email')
        .lean(),
      CitizenLocation.find({
        locationType: 'current_shared',
        isActive: true,
        consentGranted: true,
        location: { $geoWithin: { $geometry: area.boundary } }
      })
        .populate('citizenId', 'name mobile')
        .lean(),
      FloodObservation.find({ areaId: area._id }).sort({ observationDate: -1 }).limit(1).lean(),
      EmergencyRequest.find({
        requestStatus: { $nin: ['resolved', 'cancelled'] },
        location: { $geoWithin: { $geometry: area.boundary } }
      })
        .populate('citizenId', 'name mobile')
        .lean()
    ]);

    let exposedIds = new Set();
    if (floodObs.length > 0 && floodObs[0].geometry) {
      const hits = await CitizenLocation.find({
        locationType: 'registered_home',
        isActive: true,
        location: { $geoWithin: { $geometry: floodObs[0].geometry } }
      })
        .select('citizenId')
        .lean();
      exposedIds = new Set(hits.map((h) => h.citizenId.toString()));
    }

    const exposedArr = Array.from(exposedIds);
    const logs = exposedArr.length
      ? await ContactLog.find({ citizenId: { $in: exposedArr }, monitoringAreaId: area._id }).sort({ attemptedAt: -1 }).lean()
      : [];

    const contactedSet = new Set(logs.map((l) => l.citizenId.toString()));
    const confirmedSafeSet = new Set(logs.filter((l) => l.situationStatus === 'confirmed_safe').map((l) => l.citizenId.toString()));

    return res.json({
      area: { id: area._id, areaName: area.areaName, district: area.districtId?.districtName || 'Belagavi' },
      floodObservationId: floodObs[0]?._id || null,
      counts: {
        totalRegisteredInArea: homeLocs.length,
        potentiallyExposedLocations: exposedIds.size,
        currentSharedGpsInArea: sharedLocs.length,
        activeAssistanceRequests: requests.length,
        citizensContacted: contactedSet.size,
        situationUnconfirmed: Math.max(0, exposedIds.size - confirmedSafeSet.size)
      },
      exposedCitizens: homeLocs
        .filter((l) => l.citizenId && exposedIds.has(l.citizenId._id.toString()))
        .map((l) => ({
          citizenId: l.citizenId._id,
          name: l.citizenId.name,
          mobile: l.citizenId.mobile,
          addressLabel: l.addressLabel,
          coordinates: l.location.coordinates,
          contacted: contactedSet.has(l.citizenId._id.toString()),
          confirmedSafe: confirmedSafeSet.has(l.citizenId._id.toString())
        }))
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/citizens/locations/:areaId
router.get('/citizens/locations/:areaId', async (req, res) => {
  try {
    const area = await MonitoringArea.findById(req.params.areaId).lean();
    if (!area) return res.status(404).json({ message: 'Monitoring area not found.' });

    const [registeredHomes, sharedGps, emergencyRequests] = await Promise.all([
      CitizenLocation.find({
        locationType: 'registered_home',
        isActive: true,
        location: { $geoWithin: { $geometry: area.boundary } }
      })
        .populate('citizenId', 'name mobile')
        .lean(),
      CitizenLocation.find({
        locationType: 'current_shared',
        isActive: true,
        consentGranted: true,
        location: { $geoWithin: { $geometry: area.boundary } }
      })
        .populate('citizenId', 'name mobile')
        .lean(),
      EmergencyRequest.find({
        requestStatus: { $nin: ['resolved', 'cancelled'] },
        location: { $geoWithin: { $geometry: area.boundary } }
      })
        .populate('citizenId', 'name mobile')
        .lean()
    ]);

    return res.json({ area, registeredHomes, sharedGps, emergencyRequests });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/contact-logs & GET /api/eoc/contact-logs/:citizenId
router.post('/contact-logs', async (req, res) => {
  try {
    const { citizenId, monitoringAreaId, floodObservationId, contactMethod, contactOutcome, situationStatus = 'unconfirmed', notes = '' } = req.body;
    const log = await ContactLog.create({
      citizenId,
      officerId: req.user._id,
      monitoringAreaId: monitoringAreaId || undefined,
      floodObservationId: floodObservationId || undefined,
      contactMethod,
      contactOutcome,
      situationStatus,
      notes,
      attemptedAt: new Date()
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'logged_citizen_contact',
      collectionName: 'contactlogs',
      recordId: log._id,
      updatedValues: { contactMethod, contactOutcome, situationStatus },
      req
    });

    return res.status(201).json({ contactLog: log });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

router.get('/contact-logs/:citizenId', async (req, res) => {
  try {
    const contactLogs = await ContactLog.find({ citizenId: req.params.citizenId })
      .populate('officerId', 'name role')
      .sort({ attemptedAt: -1 });
    return res.json({ contactLogs });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/citizens?district=Belagavi (Exposure monitoring)
router.get('/citizens', async (req, res) => {
  try {
    const district = req.query.district || 'Belagavi';
    const [profiles, locations, floodObs, requests] = await Promise.all([
      CitizenProfile.find({ district: new RegExp(`^${district}$`, 'i') }).populate('userId', 'name email mobile isActive'),
      CitizenLocation.find({ district: new RegExp(`^${district}$`, 'i'), isActive: true }),
      FloodObservation.find().sort({ observationDate: -1 }).limit(1),
      EmergencyRequest.find({ district: new RegExp(`^${district}$`, 'i'), requestStatus: { $nin: ['resolved', 'cancelled'] } })
    ]);

    let overlappingIds = new Set();
    if (floodObs.length > 0 && floodObs[0].geometry) {
      const hits = await CitizenLocation.find({
        locationType: 'registered_home',
        isActive: true,
        location: { $geoWithin: { $geometry: floodObs[0].geometry } }
      }).select('citizenId');
      overlappingIds = new Set(hits.map((h) => h.citizenId.toString()));
    }

    const locMap = new Map();
    for (const loc of locations) {
      const cid = loc.citizenId.toString();
      if (!locMap.has(cid)) locMap.set(cid, {});
      locMap.get(cid)[loc.locationType] = loc;
    }
    const reqMap = new Map(requests.map((r) => [r.citizenId.toString(), r]));

    const citizens = profiles
      .filter((p) => p.userId && p.userId.isActive)
      .map((p) => {
        const cid = p.userId._id.toString();
        const locs = locMap.get(cid) || {};
        return {
          citizenId: cid,
          name: p.userId.name,
          mobile: p.userId.mobile,
          district: p.district,
          overlapsFloodZone: overlappingIds.has(cid),
          hasSharedLiveLocation: Boolean(locs.current_shared),
          activeAssistanceRequest: reqMap.get(cid) || null,
          registeredLocation: locs.registered_home || null,
          sharedLocation: locs.current_shared || null
        };
      });

    return res.json({ citizens });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/eoc/citizens/:id (Authorised individual view - Section 12.1 logs access)
router.get('/citizens/:id', async (req, res) => {
  try {
    const citizenId = req.params.id;
    const [user, profile, locations, emergencyRequests, contactLogs] = await Promise.all([
      User.findById(citizenId).select('-passwordHash'),
      CitizenProfile.findOne({ userId: citizenId }),
      CitizenLocation.find({ citizenId, isActive: true }),
      EmergencyRequest.find({ citizenId }).sort({ createdAt: -1 }),
      ContactLog.find({ citizenId }).populate('officerId', 'name role').sort({ attemptedAt: -1 })
    ]);

    if (!user) return res.status(404).json({ message: 'Citizen record not found.' });

    // Mandatory audit log for accessing sensitive citizen location & contact details
    await recordAudit({
      actorId: req.user._id,
      action: 'accessed_citizen_detail',
      collectionName: 'citizenprofiles',
      recordId: profile?._id,
      updatedValues: { citizenId },
      req
    });

    return res.json({ user, profile, locations, emergencyRequests, contactLogs });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/eoc/citizens/:id/contact
router.post('/citizens/:id/contact', async (req, res) => {
  try {
    const { contactMethod, contactOutcome, notes = '' } = req.body;
    const log = await ContactLog.create({
      citizenId: req.params.id,
      officerId: req.user._id,
      contactMethod,
      contactOutcome,
      notes,
      attemptedAt: new Date()
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'logged_citizen_contact',
      collectionName: 'contactlogs',
      recordId: log._id,
      updatedValues: { contactMethod, contactOutcome },
      req
    });

    return res.status(201).json({ contactLog: log });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// Resources CRUD (Module C)
router.get('/resources', async (_req, res) => {
  const resources = await Resource.find().sort({ lastVerifiedAt: -1 });
  res.json({ resources });
});

router.post('/resources', async (req, res) => {
  try {
    const resource = await Resource.create({
      ...req.body,
      verifiedBy: req.user._id,
      lastVerifiedAt: new Date(),
      verificationStatus: 'verified'
    });
    await recordAudit({
      actorId: req.user._id,
      action: 'created_resource',
      collectionName: 'resources',
      recordId: resource._id,
      updatedValues: { resourceName: resource.resourceName, operationalStatus: resource.operationalStatus },
      req
    });
    emitEocUpdate({
      eventName: 'resource:updated',
      reason: 'resource-created',
      district: resource.district
    });
    emitPublicUpdate({
      eventName: 'resource:updated',
      district: resource.district,
      payload: { resourceId: resource._id, operationalStatus: resource.operationalStatus }
    });
    res.status(201).json({ resource });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/resources/:id', async (req, res) => {
  try {
    const prev = await Resource.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ message: 'Resource not found.' });

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      { ...req.body, verifiedBy: req.user._id, lastVerifiedAt: new Date() },
      { new: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: 'updated_resource',
      collectionName: 'resources',
      recordId: resource._id,
      previousValues: { operationalStatus: prev.operationalStatus, currentOccupancy: prev.currentOccupancy },
      updatedValues: { operationalStatus: resource.operationalStatus, currentOccupancy: resource.currentOccupancy },
      req
    });

    emitEocUpdate({ eventName: 'resource:updated', reason: 'resource-updated', district: resource.district });
    emitPublicUpdate({
      eventName: 'resource:updated',
      district: resource.district,
      payload: { resourceId: resource._id, operationalStatus: resource.operationalStatus }
    });

    res.json({ resource });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.patch('/resources/:id/verify', async (req, res) => {
  try {
    const prev = await Resource.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ message: 'Resource not found.' });

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      { verificationStatus: 'verified', verifiedBy: req.user._id, lastVerifiedAt: new Date() },
      { new: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: 'verified_resource',
      collectionName: 'resources',
      recordId: resource._id,
      previousValues: { verificationStatus: prev.verificationStatus },
      updatedValues: { verificationStatus: 'verified' },
      req
    });

    emitEocUpdate({ eventName: 'resource:published', reason: 'resource-published', district: resource.district });
    emitPublicUpdate({
      eventName: 'resource:published',
      district: resource.district,
      payload: { resourceId: resource._id, resourceName: resource.resourceName }
    });

    res.json({ resource });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.patch('/resources/:id', async (req, res) => {
  try {
    const prev = await Resource.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ message: 'Resource not found.' });

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      { ...req.body, verifiedBy: req.user._id, lastVerifiedAt: new Date() },
      { new: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: 'updated_resource',
      collectionName: 'resources',
      recordId: resource._id,
      previousValues: { operationalStatus: prev.operationalStatus, currentOccupancy: prev.currentOccupancy },
      updatedValues: { operationalStatus: resource.operationalStatus, currentOccupancy: resource.currentOccupancy },
      req
    });

    emitEocUpdate({
      eventName: 'resource:updated',
      reason: 'resource-updated',
      district: resource.district
    });
    emitPublicUpdate({
      eventName: 'resource:updated',
      district: resource.district,
      payload: { resourceId: resource._id, operationalStatus: resource.operationalStatus }
    });

    res.json({ resource });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Community Reports Verification Queue (Module C)
router.get('/reports', async (req, res) => {
  const filter = req.query.status ? { verificationStatus: req.query.status } : {};
  const reports = await CommunityReport.find(filter).populate('citizenId', 'name mobile').sort({ submittedAt: -1 });
  res.json({ reports });
});

router.patch('/reports/:id/review', async (req, res) => {
  try {
    const { verificationStatus, verificationNotes = '' } = req.body;
    const prev = await CommunityReport.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ message: 'Report not found.' });

    const report = await CommunityReport.findByIdAndUpdate(
      req.params.id,
      { verificationStatus, verificationNotes, reviewedBy: req.user._id, reviewedAt: new Date() },
      { new: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: `report_${verificationStatus}`,
      collectionName: 'communityreports',
      recordId: report._id,
      previousValues: { verificationStatus: prev.verificationStatus },
      updatedValues: { verificationStatus, verificationNotes },
      req
    });

    const eventMap = {
      verified: 'report:verified',
      rejected: 'report:rejected',
      needs_more_information: 'report:more-information-requested'
    };
    emitEocUpdate({
      eventName: eventMap[verificationStatus] || 'dashboard:refresh',
      reason: `report-${verificationStatus}`,
      district: report.district
    });
    if (verificationStatus === 'verified') {
      emitPublicUpdate({
        eventName: 'report:verified',
        district: report.district,
        payload: { reportId: report._id, category: report.category }
      });
    }

    res.json({ report });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Road Conditions (Feeds Dijkstra Routing)
router.get('/roads', async (_req, res) => {
  const roads = await RoadCondition.find().sort({ lastCheckedAt: -1 });
  res.json({ roads });
});

router.post('/roads', async (req, res) => {
  try {
    const road = await RoadCondition.create({
      ...req.body,
      reportedBy: req.user._id,
      verifiedBy: req.user._id,
      verificationStatus: 'confirmed',
      lastCheckedAt: new Date()
    });

    // Sync matching Dijkstra road edge if roadSegmentId matches edgeId
    const blocked = road.condition === 'closed' || road.condition === 'flooded';
    await RoadEdge.updateMany({ edgeId: road.roadSegmentId }, { isBlocked: blocked, roadConditionId: road._id });

    await recordAudit({
      actorId: req.user._id,
      action: 'created_road_condition',
      collectionName: 'roadconditions',
      recordId: road._id,
      updatedValues: { roadName: road.roadName, condition: road.condition },
      req
    });

    res.status(201).json({ road });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.patch('/roads/:id', async (req, res) => {
  try {
    const prev = await RoadCondition.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ message: 'Road condition record not found.' });

    const road = await RoadCondition.findByIdAndUpdate(
      req.params.id,
      { ...req.body, verifiedBy: req.user._id, lastCheckedAt: new Date() },
      { new: true }
    );

    const blocked = road.condition === 'closed' || road.condition === 'flooded';
    await RoadEdge.updateMany({ $or: [{ roadConditionId: road._id }, { edgeId: road.roadSegmentId }] }, { isBlocked: blocked });

    await recordAudit({
      actorId: req.user._id,
      action: 'updated_road_condition',
      collectionName: 'roadconditions',
      recordId: road._id,
      previousValues: { condition: prev.condition },
      updatedValues: { condition: road.condition },
      req
    });

    emitEocUpdate({
      eventName: blocked ? 'road:closed' : 'road:updated',
      reason: blocked ? 'road-closed' : 'road-updated',
      district: road.district
    });
    emitPublicUpdate({
      eventName: blocked ? 'route:recalculation-required' : 'road:updated',
      district: road.district,
      payload: { roadId: road._id, roadName: road.roadName, condition: road.condition }
    });

    res.json({ road });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Publish Alerts & Dispatch Notifications (Module D)
router.get('/alerts', async (_req, res) => {
  const alerts = await Alert.find().sort({ publishedAt: -1 });
  res.json({ alerts });
});

router.post('/alerts', async (req, res) => {
  try {
    const alert = await Alert.create({
      ...req.body,
      createdBy: req.user._id,
      publishedAt: new Date(),
      publicationStatus: 'published'
    });

    // Fan-out notification entries to citizens in target districts
    const targets = alert.targetDistricts || [];
    const profileFilter = targets.includes('All') || targets.length === 0 ? {} : { district: { $in: targets } };
    const citizenProfiles = await CitizenProfile.find(profileFilter).select('userId');

    if (citizenProfiles.length > 0) {
      await Notification.insertMany(
        citizenProfiles.map((p) => ({
          userId: p.userId,
          alertId: alert._id,
          title: alert.title,
          message: alert.message,
          notificationType: alert.alertType,
          deliveredAt: new Date()
        }))
      );
    }

    await recordAudit({
      actorId: req.user._id,
      action: 'published_alert',
      collectionName: 'alerts',
      recordId: alert._id,
      updatedValues: { title: alert.title, targetDistricts: alert.targetDistricts },
      req
    });

    emitEocUpdate({
      eventName: 'alert:published',
      reason: 'alert-published',
      district: targets[0] || 'Belagavi'
    });
    targets.forEach((d) => {
      emitPublicUpdate({
        eventName: 'notification:new',
        district: d,
        payload: { alertId: alert._id, title: alert.title, severity: alert.severity }
      });
    });

    res.status(201).json({ alert, notifiedCount: citizenProfiles.length });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/alerts/:id', async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });
    await recordAudit({
      actorId: req.user._id,
      action: 'edited_alert',
      collectionName: 'alerts',
      recordId: alert._id,
      updatedValues: { title: alert.title },
      req
    });
    res.json({ alert });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.patch('/alerts/:id/publish', async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { publicationStatus: 'published', publishedAt: new Date() },
      { new: true }
    );
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });
    await recordAudit({
      actorId: req.user._id,
      action: 'published_alert',
      collectionName: 'alerts',
      recordId: alert._id,
      updatedValues: { publicationStatus: 'published' },
      req
    });
    (alert.targetDistricts || ['Belagavi']).forEach((d) => {
      emitPublicUpdate({ eventName: 'notification:new', district: d, payload: { alertId: alert._id, title: alert.title } });
    });
    res.json({ alert });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.patch('/alerts/:id/withdraw', async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(req.params.id, { publicationStatus: 'expired' }, { new: true });
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });
    await recordAudit({
      actorId: req.user._id,
      action: 'withdrew_alert',
      collectionName: 'alerts',
      recordId: alert._id,
      updatedValues: { publicationStatus: 'expired' },
      req
    });
    res.json({ alert });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// GET /api/eoc/data-status (5 reliability states per PDF Section 7.1)
router.get('/data-status', async (_req, res) => {
  try {
    const [floodObs, weatherObs, riverObs, pendingRep, verifiedRep, rejectedRep, verifiedRes, staleRes, confirmedRoads] =
      await Promise.all([
        FloodObservation.findOne().sort({ observationDate: -1 }).lean(),
        WeatherObservation.findOne().sort({ observedAt: -1 }).lean(),
        RiverObservation.findOne().sort({ observedAt: -1 }).lean(),
        CommunityReport.countDocuments({ verificationStatus: 'pending' }),
        CommunityReport.countDocuments({ verificationStatus: 'verified' }),
        CommunityReport.countDocuments({ verificationStatus: 'rejected' }),
        Resource.countDocuments({ verificationStatus: 'verified' }),
        Resource.countDocuments({ verificationStatus: 'stale' }),
        RoadCondition.countDocuments({ verificationStatus: 'confirmed' })
      ]);

    return res.json({
      sources: [
        {
          id: 'sentinel1',
          name: 'Sentinel-1 SAR / Planet + GEE',
          state: floodObs ? (floodObs.verificationStatus === 'ground_confirmed' ? 'Data verified' : 'Data received but not verified') : 'No data available',
          observedAt: floodObs?.observationDate || null,
          processedAt: floodObs?.processingDate || null
        },
        {
          id: 'imd',
          name: 'IMD Weather & Rainfall',
          state: !weatherObs ? 'No data available' : weatherObs.sourceStatus === 'unavailable' ? 'Data source unavailable' : weatherObs.validUntil && new Date(weatherObs.validUntil) < new Date() ? 'Data outdated' : 'Data verified',
          observedAt: weatherObs?.observedAt || null,
          processedAt: weatherObs?.updatedAt || null
        },
        {
          id: 'cwc',
          name: 'CWC River Gauges',
          state: riverObs ? 'Data verified' : 'No data available',
          observedAt: riverObs?.observedAt || null,
          processedAt: riverObs?.updatedAt || null
        },
        {
          id: 'reports',
          name: 'Community Reports',
          state: `${pendingRep} Pending / ${verifiedRep} Verified / ${rejectedRep} Rejected`,
          observedAt: new Date(),
          processedAt: new Date()
        },
        {
          id: 'resources',
          name: 'Emergency Resources',
          state: `${verifiedRes} Verified / ${staleRes} Outdated`,
          observedAt: new Date(),
          processedAt: new Date()
        },
        {
          id: 'roads',
          name: 'Road Conditions',
          state: `${confirmedRoads} Confirmed Segments`,
          observedAt: new Date(),
          processedAt: new Date()
        }
      ]
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// Assistance Requests (Module D)
router.get('/assistance', async (_req, res) => {
  const requests = await EmergencyRequest.find().populate('citizenId', 'name mobile').sort({ createdAt: -1 });
  res.json({ requests });
});

router.patch('/assistance/:id', async (req, res) => {
  try {
    const prev = await EmergencyRequest.findById(req.params.id).lean();
    if (!prev) return res.status(404).json({ message: 'Assistance request not found.' });

    const update = { ...req.body, assignedTo: req.user._id };
    if (req.body.requestStatus === 'resolved') update.resolvedAt = new Date();

    const request = await EmergencyRequest.findByIdAndUpdate(req.params.id, update, { new: true });

    await recordAudit({
      actorId: req.user._id,
      action: 'updated_assistance_request',
      collectionName: 'emergencyrequests',
      recordId: request._id,
      previousValues: { requestStatus: prev.requestStatus },
      updatedValues: { requestStatus: request.requestStatus },
      req
    });

    emitEocUpdate({
      eventName: 'emergency:updated',
      reason: 'emergency-updated',
      district: request.district
    });

    res.json({ request });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Audit Logs (Module F - Section 7.2)
router.get(['/audit', '/auditlogs'], async (_req, res) => {
  const logs = await AuditLog.find().populate('actorId', 'name email role').sort({ timestamp: -1 }).limit(150);
  res.json({ logs });
});

// User / Role Management — Admin Only
router.get('/staff', requireRole('admin'), async (_req, res) => {
  const staff = await EocProfile.find().populate('userId', 'name email mobile role isActive');
  res.json({ staff });
});

router.post('/staff', requireRole('admin'), async (req, res) => {
  try {
    const { name, email, password = 'ChangeMe@2026', mobile = '9999999999', role = 'eoc', designation, department, employeeCode, assignedDistricts = ['Belagavi'] } = req.body;
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({ name, email: email.toLowerCase().trim(), passwordHash, mobile, role, isActive: true, emailVerified: true });
    const eocProfile = await EocProfile.create({ userId: user._id, designation, department, employeeCode, assignedDistricts, accountStatus: 'active' });

    await recordAudit({
      actorId: req.user._id,
      action: 'created_eoc_staff',
      collectionName: 'eocprofiles',
      recordId: eocProfile._id,
      updatedValues: { employeeCode, role, designation },
      req
    });

    res.status(201).json({ user: { id: user._id, name: user.name, email: user.email, role: user.role }, eocProfile });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
