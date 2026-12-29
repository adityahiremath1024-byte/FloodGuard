// ========================================================
// FloodGuard - Google Earth Engine (COPERNICUS/S1_GRD) Service
// Server-side authentication & Sentinel-1 SAR pre/post flood analysis.
// Never exposes private keys to the frontend.
// ========================================================

const ee = require('@google/earthengine');

let geeInitialized = false;

function isGeeConfigured() {
  return (
    String(process.env.GEE_ENABLED).toLowerCase() === 'true' &&
    Boolean(process.env.GEE_PROJECT_ID) &&
    Boolean(process.env.GEE_SERVICE_ACCOUNT_EMAIL) &&
    Boolean(process.env.GEE_PRIVATE_KEY)
  );
}

function getGeeStatus() {
  if (!isGeeConfigured()) {
    return {
      configured: false,
      initialized: false,
      status: 'configuration_required',
      message: 'Satellite analysis unavailable — Earth Engine credentials are not configured.'
    };
  }
  return {
    configured: true,
    initialized: geeInitialized,
    status: geeInitialized ? 'connected' : 'ready',
    projectId: process.env.GEE_PROJECT_ID
  };
}

async function initEarthEngine() {
  if (!isGeeConfigured()) {
    throw new Error('Satellite analysis unavailable — Earth Engine credentials are not configured.');
  }
  if (geeInitialized) return true;

  const privateKey = process.env.GEE_PRIVATE_KEY.replace(/\\n/g, '\n');
  await new Promise((resolve, reject) => {
    ee.data.authenticateViaPrivateKey(
      {
        client_email: process.env.GEE_SERVICE_ACCOUNT_EMAIL,
        private_key: privateKey
      },
      () => {
        ee.initialize(
          null,
          null,
          () => {
            geeInitialized = true;
            resolve(true);
          },
          (err) => reject(new Error(err || 'Earth Engine initialization failed.'))
        );
      },
      (err) => reject(new Error(err || 'Earth Engine authentication failed.'))
    );
  });
  return true;
}

/**
 * Queries COPERNICUS/S1_GRD over AOI & date range, computes pre/post backscatter ratio,
 * masks permanent water (JRC) & steep slopes (SRTM), and returns Leaflet tile URLs + area.
 */
async function runSentinel1GeeAnalysis({
  geometry,
  preStart,
  preEnd,
  postStart,
  postEnd,
  thresholdRatio = 1.25
}) {
  if (!isGeeConfigured()) {
    return {
      available: false,
      status: 'configuration_required',
      message: 'Satellite analysis unavailable — Earth Engine credentials are not configured.'
    };
  }

  await initEarthEngine();

  const aoi = ee.Geometry(geometry);
  const collection = ee
    .ImageCollection('COPERNICUS/S1_GRD')
    .filterBounds(aoi)
    .filter(ee.Filter.eq('instrumentMode', 'IW'))
    .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'));

  const preCol = collection.filterDate(preStart, preEnd).select('VV');
  const postCol = collection.filterDate(postStart, postEnd).select('VV');

  const [preCount, postCount] = await Promise.all([
    new Promise((res, rej) => preCol.size().evaluate((v, e) => (e ? rej(e) : res(v)))),
    new Promise((res, rej) => postCol.size().evaluate((v, e) => (e ? rej(e) : res(v))))
  ]);

  if (!preCount || !postCount) {
    return {
      available: false,
      status: 'no_observations',
      preCount,
      postCount,
      message: 'No suitable Sentinel-1 observations found for the selected period.'
    };
  }

  const preImg = preCol.mosaic().focal_median(50, 'circle', 'meters').clip(aoi);
  const postImg = postCol.mosaic().focal_median(50, 'circle', 'meters').clip(aoi);
  const diff = postImg.divide(preImg);

  // Mask permanent water & steep slopes (> 5 degrees)
  const gsw = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').select('seasonality');
  const permanentWater = gsw.gte(5);
  const dem = ee.Image('USGS/SRTMGL1_003');
  const slope = ee.Terrain.slope(dem);

  const flooded = diff
    .gt(thresholdRatio)
    .updateMask(permanentWater.eq(0))
    .updateMask(slope.lt(5))
    .selfMask();

  const areaImage = flooded.multiply(ee.Image.pixelArea());
  const stats = await new Promise((res, rej) =>
    areaImage
      .reduceRegion({ reducer: ee.Reducer.sum(), geometry: aoi, scale: 30, bestEffort: true })
      .evaluate((v, e) => (e ? rej(e) : res(v)))
  );

  const floodSqKm = Number((((stats && stats.VV) || 0) / 1e6).toFixed(2));

  const [rawMap, floodMap] = await Promise.all([
    new Promise((res, rej) =>
      postImg.getMap({ min: -25, max: 0 }, (m, e) => (e ? rej(e) : res(m)))
    ),
    new Promise((res, rej) =>
      flooded.getMap({ palette: ['dc2626'] }, (m, e) => (e ? rej(e) : res(m)))
    )
  ]);

  return {
    available: true,
    status: 'completed',
    source: 'Google Earth Engine / COPERNICUS/S1_GRD',
    label: 'Satellite-derived potential flood extent — requires ground verification.',
    preCount,
    postCount,
    floodAreaSqKm: floodSqKm,
    rawSarTileUrl: rawMap.urlFormat,
    floodExtentTileUrl: floodMap.urlFormat,
    algorithmSettings: {
      collection: 'COPERNICUS/S1_GRD',
      polarisation: 'VV',
      instrumentMode: 'IW',
      speckleFilterRadiusMeters: 50,
      thresholdRatio,
      permanentWaterMask: 'JRC/GSW1_4/GlobalSurfaceWater',
      slopeMaskMaxDegrees: 5
    },
    processedAt: new Date().toISOString()
  };
}

module.exports = {
  isGeeConfigured,
  getGeeStatus,
  initEarthEngine,
  runSentinel1GeeAnalysis
};
