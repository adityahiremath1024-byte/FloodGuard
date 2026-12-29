// ========================================================
// FloodGuard - EOC Dashboard Calculation & Spatial Service
// Computes real MongoDB statistics, map layers, and activity
// ========================================================

const {
  User,
  CitizenLocation,
  District,
  MonitoringArea,
  FloodObservation,
  WeatherObservation,
  RiverObservation,
  Resource,
  CommunityReport,
  EmergencyRequest,
  Alert,
  ContactLog
} = require('../models');

const GPS_FRESHNESS_MS = 60 * 60 * 1000; // 60 minutes freshness window

async function resolveContext(districtName = 'Belagavi', areaId = null) {
  const districtRegex = new RegExp(`^${districtName}$`, 'i');
  const district = await District.findOne({ districtName: districtRegex }).lean();

  let area = null;
  if (areaId) {
    area = await MonitoringArea.findById(areaId).lean();
  }
  if (!area && district) {
    area = await MonitoringArea.findOne({ districtId: district._id, monitoringStatus: 'active' }).lean();
  }

  const boundary = area?.boundary || district?.boundary || null;
  const floodFilter = area ? { areaId: area._id } : {};
  const floodObs = await FloodObservation.find(floodFilter).sort({ observationDate: -1 }).limit(3).lean();

  return { districtName, district, area, boundary, floodObs };
}

function buildSourceStatus(weather, floodObs, rivers) {
  const now = Date.now();

  let satelliteStatus = 'no_data';
  if (floodObs.length > 0) {
    const obs = floodObs[0];
    if (obs.analysisStatus === 'unavailable') satelliteStatus = 'unavailable';
    else if (obs.verificationStatus === 'ground_confirmed') satelliteStatus = 'verified';
    else satelliteStatus = 'unverified'; // satellite-derived potential flooding
  }

  let weatherStatus = 'unavailable';
  if (weather) {
    if (weather.sourceStatus === 'unavailable') weatherStatus = 'unavailable';
    else if (weather.validUntil && new Date(weather.validUntil).getTime() < now) weatherStatus = 'outdated';
    else weatherStatus = 'verified';
  }

  let riverStatus = 'no_data';
  if (rivers.length > 0) {
    const ageMs = now - new Date(rivers[0].observedAt).getTime();
    riverStatus = ageMs > 6 * 3600 * 1000 ? 'outdated' : 'verified';
  }

  return {
    satellite: {
      status: satelliteStatus,
      source: floodObs[0]?.source || 'Sentinel-1 / Google Earth Engine',
      observedAt: floodObs[0]?.observationDate || null,
      processedAt: floodObs[0]?.processingDate || null
    },
    weather: {
      status: weatherStatus,
      source: weather?.provider || 'IMD',
      observedAt: weather?.observedAt || null,
      rainfallMm: weatherStatus === 'unavailable' ? null : weather?.rainfallMm ?? null,
      warningLevel: weather?.warningLevel || 'none'
    },
    river: {
      status: riverStatus,
      source: rivers[0]?.provider || 'CWC',
      stationName: rivers[0]?.stationName || null,
      waterLevel: rivers[0]?.waterLevel ?? null,
      dangerLevel: rivers[0]?.dangerLevel ?? null,
      observedAt: rivers[0]?.observedAt || null
    }
  };
}

async function getDashboardSummary({ district = 'Belagavi', areaId = null }) {
  const ctx = await resolveContext(district, areaId);
  const districtRegex = new RegExp(`^${ctx.districtName}$`, 'i');

  const homeQuery = { locationType: 'registered_home', isActive: true };
  if (ctx.boundary) {
    homeQuery.location = { $geoWithin: { $geometry: ctx.boundary } };
  } else {
    homeQuery.district = districtRegex;
  }

  const sharedQuery = { locationType: 'current_shared', isActive: true, consentGranted: true };
  if (ctx.boundary) {
    sharedQuery.location = { $geoWithin: { $geometry: ctx.boundary } };
  } else {
    sharedQuery.district = districtRegex;
  }

  const [homeLocs, sharedLocs, activeRequestsCount, pendingReportsCount, resources, weather, rivers] = await Promise.all([
    CitizenLocation.find(homeQuery).select('citizenId location').lean(),
    CitizenLocation.find(sharedQuery).select('citizenId capturedAt').lean(),
    EmergencyRequest.countDocuments({
      district: districtRegex,
      requestStatus: { $nin: ['resolved', 'cancelled'] }
    }),
    CommunityReport.countDocuments({ district: districtRegex, verificationStatus: 'pending' }),
    Resource.find({ district: districtRegex }).lean(),
    ctx.district ? WeatherObservation.findOne({ districtId: ctx.district._id }).sort({ observedAt: -1 }).lean() : null,
    RiverObservation.find({ district: districtRegex }).sort({ observedAt: -1 }).limit(3).lean()
  ]);

  const distinctRegisteredIds = new Set(homeLocs.map((l) => l.citizenId.toString()));

  // Fresh shared GPS locations (exclude stale positions from "current" count)
  const freshCutoff = Date.now() - GPS_FRESHNESS_MS;
  const freshSharedIds = new Set(
    sharedLocs.filter((l) => new Date(l.capturedAt).getTime() >= freshCutoff).map((l) => l.citizenId.toString())
  );

  // Potentially exposed saved locations intersecting active flood polygon
  let exposedCitizenIds = new Set();
  if (ctx.floodObs.length > 0 && ctx.floodObs[0].geometry) {
    const exposedHits = await CitizenLocation.find({
      locationType: 'registered_home',
      isActive: true,
      location: { $geoWithin: { $geometry: ctx.floodObs[0].geometry } }
    })
      .select('citizenId')
      .lean();
    exposedCitizenIds = new Set(exposedHits.map((h) => h.citizenId.toString()));
  }

  // Contacted vs Situation Unconfirmed among potentially exposed citizens
  let contactedIds = new Set();
  let confirmedSafeIds = new Set();
  if (exposedCitizenIds.size > 0) {
    const exposedArr = Array.from(exposedCitizenIds);
    const contactQuery = { citizenId: { $in: exposedArr } };
    if (ctx.area) contactQuery.monitoringAreaId = ctx.area._id;

    const logs = await ContactLog.find(contactQuery).sort({ attemptedAt: -1 }).lean();
    for (const log of logs) {
      const cid = log.citizenId.toString();
      contactedIds.add(cid);
      if (log.situationStatus === 'confirmed_safe') {
        confirmedSafeIds.add(cid);
      }
    }
  }

  const operationalResources = resources.filter((r) => r.operationalStatus === 'operational').length;
  const attentionResources = resources.filter((r) =>
    ['full', 'temporarily_closed', 'unavailable'].includes(r.operationalStatus)
  ).length;

  return {
    district: ctx.districtName,
    area: ctx.area ? { id: ctx.area._id, areaName: ctx.area.areaName, status: ctx.area.monitoringStatus } : null,
    monitoringStatus: ctx.area?.monitoringStatus || 'active',
    lastFloodObservationAt: ctx.floodObs[0]?.observationDate || null,
    lastUpdatedAt: new Date().toISOString(),
    stats: {
      registeredCitizens: distinctRegisteredIds.size,
      potentiallyExposedLocations: exposedCitizenIds.size,
      currentSharedLocations: freshSharedIds.size,
      activeAssistanceRequests: activeRequestsCount,
      citizensContacted: contactedIds.size,
      situationUnconfirmed: Math.max(0, exposedCitizenIds.size - confirmedSafeIds.size)
    },
    operationalOverview: {
      operationalResources,
      fullOrClosedResources: attentionResources,
      pendingReports: pendingReportsCount,
      activeRequests: activeRequestsCount
    },
    sourceStatuses: buildSourceStatus(weather, ctx.floodObs, rivers)
  };
}

async function getDashboardMap({ district = 'Belagavi', areaId = null }) {
  const ctx = await resolveContext(district, areaId);
  const districtRegex = new RegExp(`^${ctx.districtName}$`, 'i');
  const freshCutoff = Date.now() - GPS_FRESHNESS_MS;

  const [registeredHomes, sharedGps, emergencyRequests, resources, reports] = await Promise.all([
    CitizenLocation.find({ district: districtRegex, locationType: 'registered_home', isActive: true })
      .populate('citizenId', 'name mobile')
      .lean(),
    CitizenLocation.find({ district: districtRegex, locationType: 'current_shared', isActive: true, consentGranted: true })
      .populate('citizenId', 'name mobile')
      .lean(),
    EmergencyRequest.find({ district: districtRegex, requestStatus: { $nin: ['resolved', 'cancelled'] } })
      .populate('citizenId', 'name mobile')
      .lean(),
    Resource.find({ district: districtRegex }).lean(),
    CommunityReport.find({
      district: districtRegex,
      verificationStatus: { $in: ['pending', 'verified'] }
    })
      .sort({ submittedAt: -1 })
      .limit(30)
      .lean()
  ]);

  return {
    district: ctx.districtName,
    districtBoundary: ctx.district?.boundary || null,
    monitoringAreaBoundary: ctx.area?.boundary || null,
    floodObservations: ctx.floodObs,
    registeredCitizenLocations: registeredHomes.map((l) => ({
      id: l._id,
      citizenId: l.citizenId?._id,
      name: l.citizenId?.name || 'Registered Citizen',
      coordinates: l.location.coordinates,
      addressLabel: l.addressLabel
    })),
    currentSharedLocations: sharedGps.map((l) => ({
      id: l._id,
      citizenId: l.citizenId?._id,
      name: l.citizenId?.name || 'Citizen',
      coordinates: l.location.coordinates,
      capturedAt: l.capturedAt,
      isStale: new Date(l.capturedAt).getTime() < freshCutoff
    })),
    emergencyAssistanceLocations: emergencyRequests.map((r) => ({
      id: r._id,
      citizenId: r.citizenId?._id,
      name: r.citizenId?.name || 'Citizen',
      mobile: r.citizenId?.mobile || '',
      coordinates: r.location.coordinates,
      priority: r.priority,
      requestStatus: r.requestStatus,
      peopleAffected: r.peopleAffected,
      description: r.description,
      createdAt: r.createdAt
    })),
    resources,
    reports
  };
}

async function getDashboardActivity({ district = 'Belagavi' }) {
  const districtRegex = new RegExp(`^${district}$`, 'i');

  const [recentUsers, recentLocations, recentRequests, recentReports, latestAlerts, weather, rivers, floodObs] =
    await Promise.all([
      User.find({ role: 'citizen' }).select('name createdAt').sort({ createdAt: -1 }).limit(5).lean(),
      CitizenLocation.find({ district: districtRegex, isActive: true })
        .populate('citizenId', 'name')
        .sort({ capturedAt: -1 })
        .limit(5)
        .lean(),
      EmergencyRequest.find({ district: districtRegex })
        .populate('citizenId', 'name')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      CommunityReport.find({ district: districtRegex })
        .populate('citizenId', 'name')
        .sort({ submittedAt: -1 })
        .limit(6)
        .lean(),
      Alert.find({ publicationStatus: 'published' }).sort({ publishedAt: -1 }).limit(5).lean(),
      WeatherObservation.findOne().sort({ observedAt: -1 }).lean(),
      RiverObservation.find({ district: districtRegex }).sort({ observedAt: -1 }).limit(2).lean(),
      FloodObservation.find().sort({ observationDate: -1 }).limit(1).lean()
    ]);

  const feed = [];

  recentRequests.forEach((r) =>
    feed.push({
      type: 'emergency_request',
      title: `Emergency Request (${r.priority.toUpperCase()}) — ${r.citizenId?.name || 'Citizen'}`,
      detail: r.description,
      timestamp: r.createdAt,
      status: r.requestStatus
    })
  );
  recentReports.forEach((rep) =>
    feed.push({
      type: 'community_report',
      title: `Report (${rep.category}) — ${rep.citizenId?.name || 'Citizen'}`,
      detail: rep.description,
      timestamp: rep.submittedAt,
      status: rep.verificationStatus
    })
  );
  recentLocations.forEach((loc) =>
    feed.push({
      type: 'location_update',
      title: `${loc.locationType === 'current_shared' ? 'Live GPS Shared' : 'Home Location Saved'} — ${loc.citizenId?.name || 'Citizen'}`,
      detail: loc.addressLabel || 'Updated geographical coordinates in MongoDB',
      timestamp: loc.capturedAt || loc.createdAt,
      status: loc.locationType
    })
  );
  latestAlerts.forEach((al) =>
    feed.push({
      type: 'eoc_alert',
      title: `EOC Update: ${al.title}`,
      detail: al.message,
      timestamp: al.publishedAt,
      status: al.severity
    })
  );
  recentUsers.forEach((u) =>
    feed.push({
      type: 'registration',
      title: `New Citizen Registered: ${u.name}`,
      detail: 'Permanent geographical profile stored in MongoDB',
      timestamp: u.createdAt,
      status: 'registered'
    })
  );

  feed.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return {
    district,
    activity: feed.slice(0, 15),
    sourceStatuses: buildSourceStatus(weather, floodObs, rivers)
  };
}

module.exports = {
  getDashboardSummary,
  getDashboardMap,
  getDashboardActivity
};
