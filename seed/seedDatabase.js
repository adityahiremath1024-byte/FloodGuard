// ========================================================
// FloodGuard - Initial MongoDB Seed Script
// Populates all 21 collections in the shared `floodguard` DB
// Usage: npm run seed
// ========================================================

require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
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
  EmergencyRequest,
  Alert,
  Notification,
  ContactLog,
  RoadNode,
  RoadEdge,
  PopulationExposure,
  PriorityAssessment,
  AuditLog
} = require('../models');

async function seed() {
  await connectDB();
  console.log('[Seed] Clearing existing collections...');

  await Promise.all([
    User.deleteMany({}),
    CitizenProfile.deleteMany({}),
    EocProfile.deleteMany({}),
    CitizenLocation.deleteMany({}),
    District.deleteMany({}),
    MonitoringArea.deleteMany({}),
    FloodObservation.deleteMany({}),
    WeatherObservation.deleteMany({}),
    RiverObservation.deleteMany({}),
    Resource.deleteMany({}),
    CommunityReport.deleteMany({}),
    RoadCondition.deleteMany({}),
    EmergencyRequest.deleteMany({}),
    Alert.deleteMany({}),
    Notification.deleteMany({}),
    ContactLog.deleteMany({}),
    RoadNode.deleteMany({}),
    RoadEdge.deleteMany({}),
    PopulationExposure.deleteMany({}),
    PriorityAssessment.deleteMany({}),
    AuditLog.deleteMany({})
  ]);

  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'ChangeMe@123';
  const hash = await bcrypt.hash(defaultPassword, 10);

  // 1. Users (Citizen, EOC Head, Admin)
  const [citizenUser, eocUser, adminUser] = await User.create([
    {
      name: 'Aditya Patil',
      email: 'citizen@floodguard.in',
      passwordHash: hash,
      mobile: '+91 98450 12345',
      role: 'citizen',
      isActive: true,
      emailVerified: true
    },
    {
      name: 'Head Rajesh Patil',
      email: 'eoc@floodguard.in',
      passwordHash: hash,
      mobile: '+91 831 240 7000',
      role: 'eoc',
      isActive: true,
      emailVerified: true
    },
    {
      name: 'Admin K. Deshmukh',
      email: 'admin@floodguard.in',
      passwordHash: hash,
      mobile: '+91 831 240 7001',
      role: 'admin',
      isActive: true,
      emailVerified: true
    }
  ]);

  // 2 & 3. Profiles
  await CitizenProfile.create({
    userId: citizenUser._id,
    district: 'Belagavi',
    state: 'Karnataka',
    preferredLanguage: 'English',
    emergencyContact: { name: 'Suresh Patil', relationship: 'Father', phone: '+91 831 240 9988' },
    locationSharingConsent: true
  });

  await EocProfile.create([
    {
      userId: eocUser._id,
      designation: 'Rescue Team Head',
      department: 'DDMA Belagavi',
      assignedDistricts: ['Belagavi', 'Khanapur'],
      permissions: ['monitor', 'verify', 'dispatch', 'publish'],
      employeeCode: 'PATIL-EOC-104',
      accountStatus: 'active'
    },
    {
      userId: adminUser._id,
      designation: 'Control Centre Administrator',
      department: 'State EOC',
      assignedDistricts: ['Belagavi'],
      permissions: ['monitor', 'verify', 'dispatch', 'publish', 'admin'],
      employeeCode: 'ADMIN-EOC-001',
      accountStatus: 'active'
    }
  ]);

  // 4. Citizen Locations (GeoJSON [longitude, latitude])
  await CitizenLocation.create([
    {
      citizenId: citizenUser._id,
      locationType: 'registered_home',
      location: { type: 'Point', coordinates: [74.4977, 15.8497] },
      district: 'Belagavi',
      addressLabel: 'Plot 42, 2nd Cross, Tilakwadi, Belagavi',
      source: 'registration_map',
      consentGranted: true,
      isActive: true
    },
    {
      citizenId: citizenUser._id,
      locationType: 'current_shared',
      location: { type: 'Point', coordinates: [74.4950, 15.8480] },
      district: 'Belagavi',
      source: 'browser_gps',
      consentGranted: true,
      isActive: true
    }
  ]);

  // 5. District Boundary
  const belagaviDistrict = await District.create({
    districtName: 'Belagavi',
    state: 'Karnataka',
    districtCode: 'KA-BGM',
    boundary: {
      type: 'Polygon',
      coordinates: [[[74.44, 15.80], [74.56, 15.80], [74.56, 15.90], [74.44, 15.90], [74.44, 15.80]]]
    },
    areaSqKm: 13415,
    dataSource: 'Survey of India / Census GeoJSON'
  });

  // 6. Monitoring Area
  const sector3Area = await MonitoringArea.create({
    areaName: 'Sector 3: Shahapur & Tilakwadi Basin',
    districtId: belagaviDistrict._id,
    boundary: {
      type: 'Polygon',
      coordinates: [[[74.47, 15.82], [74.52, 15.82], [74.52, 15.87], [74.47, 15.87], [74.47, 15.82]]]
    },
    createdBy: eocUser._id,
    monitoringStatus: 'active'
  });

  // 7, 8, 9. Flood, Weather, River Observations
  await FloodObservation.create({
    areaId: sector3Area._id,
    source: 'Sentinel-1 / Google Earth Engine',
    satellite: 'Sentinel-1 SAR',
    geometry: {
      type: 'Polygon',
      coordinates: [[[74.475, 15.828], [74.495, 15.828], [74.495, 15.852], [74.475, 15.852], [74.475, 15.828]]]
    },
    observationDate: new Date(Date.now() - 3600 * 1000 * 3),
    processingDate: new Date(Date.now() - 3600 * 1000 * 2.3),
    floodAreaSqKm: 14.6,
    confidence: 0.91,
    analysisStatus: 'completed',
    verificationStatus: 'potential_satellite'
  });

  await WeatherObservation.create({
    districtId: belagaviDistrict._id,
    provider: 'IMD',
    observationType: 'rainfall_and_warning',
    rainfallMm: 74.2,
    temperature: 23.5,
    humidity: 91,
    warningLevel: 'orange',
    forecastData: [{ window: 'Next 24h', expectedMm: 95 }],
    observedAt: new Date(Date.now() - 1800 * 1000),
    validUntil: new Date(Date.now() + 86400 * 1000),
    sourceStatus: 'available'
  });

  await RiverObservation.create({
    riverName: 'Ghataprabha',
    stationName: 'Gokak Falls',
    district: 'Belagavi',
    waterLevel: 586.4,
    dangerLevel: 587.2,
    discharge: 34500,
    trend: 'rising',
    provider: 'CWC',
    observedAt: new Date(Date.now() - 2400 * 1000)
  });

  // 10. Verified Resources
  const [shelter1, hospital1] = await Resource.create([
    {
      resourceName: 'Government Model High School Shelter',
      resourceType: 'shelter',
      description: 'High-ground school shelter with dry rations, clean water, and backup generator.',
      location: { type: 'Point', coordinates: [74.5080, 15.8560] },
      district: 'Belagavi',
      capacity: 250,
      currentOccupancy: 110,
      operationalStatus: 'operational',
      contactNumber: '+91 831 240 7111',
      accessibility: ['Wheelchair ramp', 'Medical bay'],
      lastVerifiedAt: new Date(),
      verifiedBy: eocUser._id,
      verificationStatus: 'verified'
    },
    {
      resourceName: 'District Civil Hospital Emergency Trauma Ward',
      resourceType: 'hospital',
      description: '24/7 emergency triage, ICU, and ambulance hub.',
      location: { type: 'Point', coordinates: [74.5150, 15.8650] },
      district: 'Belagavi',
      capacity: 120,
      currentOccupancy: 45,
      operationalStatus: 'operational',
      contactNumber: '+91 831 242 0244',
      accessibility: ['Step-free ICU', 'Ambulance bay'],
      lastVerifiedAt: new Date(),
      verifiedBy: eocUser._id,
      verificationStatus: 'verified'
    }
  ]);

  // 11. Community Report
  await CommunityReport.create({
    citizenId: citizenUser._id,
    category: 'road_flooding',
    description: 'Water level 1.8 ft under Tilakwadi 3rd Cross railway bridge.',
    location: { type: 'Point', coordinates: [74.4990, 15.8450] },
    district: 'Belagavi',
    photoUrls: [],
    verificationStatus: 'verified',
    reviewedBy: eocUser._id,
    reviewedAt: new Date(),
    verificationNotes: 'Verified by EOC Sector 1 and added to routing closures.'
  });

  // 12. Road Conditions
  const closedRoad = await RoadCondition.create({
    roadName: 'NH-48 Service Road near Kali Embankment',
    roadSegmentId: 'edge_nh48_service',
    geometry: {
      type: 'LineString',
      coordinates: [[74.5020, 15.8520], [74.5090, 15.8610]]
    },
    district: 'Belagavi',
    condition: 'flooded',
    verificationStatus: 'confirmed',
    reportedBy: eocUser._id,
    verifiedBy: eocUser._id,
    lastCheckedAt: new Date()
  });

  // 17 & 18. Dijkstra Road Network (roadnodes & roadedges)
  const [nHome, nCongress, nClub, nShelter1, nNH48, nHospital] = await RoadNode.create([
    { nodeId: 'home', label: 'Tilakwadi Home', location: { type: 'Point', coordinates: [74.4977, 15.8497] }, latitude: 15.8497, longitude: 74.4977, elevationMeters: 756, district: 'Belagavi' },
    { nodeId: 'congress_rd', label: 'Congress Road Junction', location: { type: 'Point', coordinates: [74.5020, 15.8520] }, latitude: 15.8520, longitude: 74.5020, elevationMeters: 760, district: 'Belagavi' },
    { nodeId: 'club_rd_ridge', label: 'Club Road Ridge', location: { type: 'Point', coordinates: [74.5060, 15.8580] }, latitude: 15.8580, longitude: 74.5060, elevationMeters: 768, district: 'Belagavi' },
    { nodeId: 'res_b1', label: 'Govt Model High School Shelter', location: { type: 'Point', coordinates: [74.5080, 15.8560] }, latitude: 15.8560, longitude: 74.5080, elevationMeters: 768, district: 'Belagavi' },
    { nodeId: 'nh48_service', label: 'NH-48 Kali Service Cut', location: { type: 'Point', coordinates: [74.5090, 15.8610] }, latitude: 15.8610, longitude: 74.5090, elevationMeters: 745, district: 'Belagavi' },
    { nodeId: 'res_b2', label: 'District Civil Hospital', location: { type: 'Point', coordinates: [74.5150, 15.8650] }, latitude: 15.8650, longitude: 74.5150, elevationMeters: 765, district: 'Belagavi' }
  ]);

  await RoadEdge.create([
    {
      edgeId: 'edge_home_congress',
      roadName: 'Congress Road North',
      startNode: nHome._id,
      endNode: nCongress._id,
      geometry: { type: 'LineString', coordinates: [[74.4977, 15.8497], [74.5020, 15.8520]] },
      distanceMeters: 550,
      travelTimeSeconds: 110,
      elevationMeters: 758,
      riskFactor: 0.1,
      isBlocked: false,
      district: 'Belagavi'
    },
    {
      edgeId: 'edge_congress_club',
      roadName: 'Club Road Elevated Ridge',
      startNode: nCongress._id,
      endNode: nClub._id,
      geometry: { type: 'LineString', coordinates: [[74.5020, 15.8520], [74.5060, 15.8580]] },
      distanceMeters: 800,
      travelTimeSeconds: 140,
      elevationMeters: 766,
      riskFactor: 0,
      isBlocked: false,
      district: 'Belagavi'
    },
    {
      edgeId: 'edge_club_shelter1',
      roadName: 'Central Ground Shelter Access Way',
      startNode: nClub._id,
      endNode: nShelter1._id,
      geometry: { type: 'LineString', coordinates: [[74.5060, 15.8580], [74.5080, 15.8560]] },
      distanceMeters: 350,
      travelTimeSeconds: 70,
      elevationMeters: 768,
      riskFactor: 0,
      isBlocked: false,
      district: 'Belagavi'
    },
    {
      edgeId: 'edge_nh48_service',
      roadName: 'NH-48 Service Road Lower Cut',
      startNode: nCongress._id,
      endNode: nNH48._id,
      geometry: { type: 'LineString', coordinates: [[74.5020, 15.8520], [74.5090, 15.8610]] },
      distanceMeters: 1200,
      travelTimeSeconds: 220,
      elevationMeters: 745,
      riskFactor: 4.5,
      roadConditionId: closedRoad._id,
      isBlocked: true,
      district: 'Belagavi'
    },
    {
      edgeId: 'edge_club_hospital',
      roadName: 'Hospital High Approach Road',
      startNode: nClub._id,
      endNode: nHospital._id,
      geometry: { type: 'LineString', coordinates: [[74.5060, 15.8580], [74.5150, 15.8650]] },
      distanceMeters: 1250,
      travelTimeSeconds: 210,
      elevationMeters: 766,
      riskFactor: 0.1,
      isBlocked: false,
      district: 'Belagavi'
    }
  ]);

  // 13. Emergency Request
  await EmergencyRequest.create({
    citizenId: citizenUser._id,
    location: { type: 'Point', coordinates: [74.4952, 15.8482] },
    district: 'Belagavi',
    requestType: 'boat_rescue',
    description: 'Water reached ~3.2 ft on ground floor; 4 family members sheltered on 1st floor terrace.',
    peopleAffected: 4,
    assistanceRequired: 'NDRF Boat evacuation',
    priority: 'critical',
    requestStatus: 'received'
  });

  // 14 & 15. Alerts & Notifications
  const alert = await Alert.create({
    title: 'Ghataprabha Controlled Discharge — Relocate to High Ground',
    message: 'Discharge increased to 34,500 cusecs. Residents in low-lying wards should move to Govt Model High School Shelter.',
    alertType: 'flood_warning',
    severity: 'emergency',
    targetDistricts: ['Belagavi'],
    createdBy: eocUser._id,
    source: 'Rescue Team EOC',
    publicationStatus: 'published',
    publishedAt: new Date(),
    expiresAt: new Date(Date.now() + 86400 * 1000)
  });

  await Notification.create({
    userId: citizenUser._id,
    alertId: alert._id,
    title: alert.title,
    message: alert.message,
    notificationType: 'flood_warning',
    isRead: false
  });

  // 16. Contact Log
  await ContactLog.create({
    citizenId: citizenUser._id,
    officerId: eocUser._id,
    contactMethod: 'phone',
    contactOutcome: 'Connected - Confirmed Safe on 1st Floor Terrace',
    notes: 'NDRF Boat 2 notified for priority evacuation.'
  });

  // 19 & 20. WorldPop Exposure & Priority Assessment
  await PopulationExposure.create({
    areaId: sector3Area._id,
    source: 'WorldPop',
    estimatedPopulation: 3420,
    estimatedAreaSqKm: 14.6,
    boundary: sector3Area.boundary,
    datasetDate: new Date('2026-01-01')
  });

  await PriorityAssessment.create({
    areaId: sector3Area._id,
    floodExtentFactor: 92,
    rainfallFactor: 85,
    riverFactor: 90,
    populationExposureFactor: 95,
    citizenExposureFactor: 88,
    communityReportFactor: 84,
    resourceAvailabilityFactor: 70,
    priorityScore: 94,
    explanation: 'WorldPop estimates 3,420 residents in Sector 3 with Ghataprabha above warning stage and 2 feeder roads closed.',
    reviewedBy: eocUser._id
  });

  // 21. Audit Log
  await AuditLog.create({
    actorId: eocUser._id,
    action: 'seed_initialized',
    collectionName: 'system',
    updatedValues: { collectionsSeeded: 21, shelterId: shelter1._id, hospitalId: hospital1._id },
    timestamp: new Date()
  });

  console.log('[Seed] Successfully populated all 21 collections in database "floodguard"!');
  console.log('[Seed] Seeded accounts use SEED_DEFAULT_PASSWORD from .env (or ChangeMe@123 if unset).');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
