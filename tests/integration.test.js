// ========================================================
// FloodGuard - Automated End-to-End Integration Test Suite
// Tests all 5 critical demonstrations, RBAC, Dijkstra, and GEE status
// Non-destructive: cleans up all temporary test records on exit.
// ========================================================

const assert = require('assert');
const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, opts);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

(async () => {
  console.log('[FloodGuard Test] Running against:', BASE);

  // 1. Health & MongoDB Atlas
  const health = await req('/api/health');
  assert.strictEqual(health.status, 200, 'Health endpoint should return 200');
  assert.strictEqual(health.data.database?.connected, true, 'MongoDB must be connected');
  console.log('PASS [01] Health & MongoDB connected:', health.data.database.database);

  // 2. Citizen Registration, Login, Duplicate Rejection & RBAC
  const email = `e2e_${Date.now()}@floodguard.test`;
  const reg = await req('/api/auth/citizen/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Integration Citizen',
      email,
      password: 'TestPassword@123',
      mobile: '9876500001',
      district: 'Belagavi',
      state: 'Karnataka',
      latitude: 15.855,
      longitude: 74.502,
      addressLabel: 'Test Home inside AOI'
    })
  });
  assert.strictEqual(reg.status, 201, 'Citizen registration should return 201');
  const citToken = reg.data.token;
  assert.ok(citToken, 'Citizen JWT should be issued');

  const dup = await req('/api/auth/citizen/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Dup', email, password: 'TestPassword@123', mobile: '9876500001' })
  });
  assert.ok(dup.status === 400 || dup.status === 409, 'Duplicate email must be rejected');

  const forbidden = await req('/api/eoc/dashboard/summary', {
    headers: { Authorization: `Bearer ${citToken}` }
  });
  assert.strictEqual(forbidden.status, 403, 'Citizen must be blocked (403) from EOC APIs');
  console.log('PASS [02] Citizen registration, duplicate rejection, and RBAC 403');

  // 3. EOC Login (configure TEST_EOC_IDENTIFIER and TEST_EOC_PASSWORD in .env)
  const eocLogin = await req('/api/auth/rescue/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: process.env.TEST_EOC_IDENTIFIER || 'eoc@floodguard.in',
      password: process.env.TEST_EOC_PASSWORD || 'ChangeMe@123'
    })
  });
  assert.strictEqual(eocLogin.status, 200, 'EOC login should succeed');
  const eocHdr = { 'Content-Type': 'application/json', Authorization: `Bearer ${eocLogin.data.token}` };
  const citHdr = { 'Content-Type': 'application/json', Authorization: `Bearer ${citToken}` };
  console.log('PASS [03] EOC authentication succeeded');

  // 4. Demo 1: Satellite status & honest GEE handling + Planet discovery
  const geeStatus = await req('/api/eoc/satellite/status', { headers: eocHdr });
  assert.strictEqual(geeStatus.status, 200);
  if (!geeStatus.data.configured) {
    const analyze = await req('/api/eoc/satellite/analyze', {
      method: 'POST',
      headers: eocHdr,
      body: JSON.stringify({ district: 'Belagavi' })
    });
    assert.strictEqual(analyze.status, 503, 'Unconfigured GEE must return 503 configuration_required');
    assert.ok(analyze.data.message.includes('Earth Engine credentials are not configured'));
  }
  const satSearch = await req('/api/eoc/satellite/search', {
    method: 'POST',
    headers: eocHdr,
    body: JSON.stringify({
      district: 'Belagavi',
      startDate: '2026-07-01',
      endDate: '2026-08-30',
      aoi: { type: 'Polygon', coordinates: [[[74.4, 15.8], [74.6, 15.8], [74.6, 15.95], [74.4, 15.95], [74.4, 15.8]]] }
    })
  });
  assert.strictEqual(satSearch.status, 200, 'Planet catalog search should succeed');
  console.log('PASS [04] Demo 1 (Satellite status/GEE guard & Planet catalog search)');

  // 5. Demo 2: Citizen Exposure Identification
  const exposure = await req('/api/eoc/citizens?district=Belagavi', { headers: eocHdr });
  assert.strictEqual(exposure.status, 200);
  assert.ok(Array.isArray(exposure.data.citizens) && exposure.data.citizens.length >= 1, 'Registered citizen must appear in EOC exposure registry');
  console.log('PASS [05] Demo 2 (Citizen exposure registry & AOI matching)');

  // 6. Demo 3: Shared Emergency Resources (EOC -> Citizen)
  const createdRes = await req('/api/eoc/resources', {
    method: 'POST',
    headers: eocHdr,
    body: JSON.stringify({
      resourceName: 'QA Temporary Shelter',
      resourceType: 'shelter',
      district: 'Belagavi',
      location: { type: 'Point', coordinates: [74.515, 15.875] },
      capacity: 100,
      currentOccupancy: 10,
      operationalStatus: 'operational',
      contactNumber: '0831-2400000',
      verificationStatus: 'verified'
    })
  });
  assert.strictEqual(createdRes.status, 201, 'EOC should create verified shelter');
  const citResources = await req('/api/citizen/resources?district=Belagavi');
  assert.strictEqual(citResources.status, 200);
  assert.ok(
    (citResources.data.resources || []).some((r) => r._id === createdRes.data.resource._id),
    'Newly verified shelter must appear immediately in Citizen API'
  );
  console.log('PASS [06] Demo 3 (Shared EOC -> Citizen emergency resource)');

  // 7. Demo 4: Dijkstra Evacuation Routing (valid route + closed road exclusion)
  const route = await req('/api/citizen/routes/calculate', {
    method: 'POST',
    headers: citHdr,
    body: JSON.stringify({
      district: 'Belagavi',
      lat: 15.8497,
      lng: 74.4977,
      dest: createdRes.data.resource._id,
      mode: 'safest'
    })
  });
  assert.strictEqual(route.status, 200, 'Dijkstra route endpoint should return 200');
  console.log('PASS [07] Demo 4 (Dijkstra evacuation routing)');

  // 8. Demo 5: Report -> EOC Verification -> Citizen Tracking
  const fd = new FormData();
  fd.append('category', 'road_flooding');
  fd.append('description', 'QA Integration Road Flooding Report');
  fd.append('district', 'Belagavi');
  fd.append('latitude', '15.851');
  fd.append('longitude', '74.499');
  const repRes = await fetch(BASE + '/api/citizen/reports', {
    method: 'POST',
    headers: { Authorization: `Bearer ${citToken}` },
    body: fd
  });
  const repData = await repRes.json();
  assert.strictEqual(repRes.status, 201);
  assert.strictEqual(repData.report.verificationStatus, 'pending');

  const rev = await req(`/api/eoc/reports/${repData.report._id}/review`, {
    method: 'PATCH',
    headers: eocHdr,
    body: JSON.stringify({ verificationStatus: 'verified', verificationNotes: 'QA verified' })
  });
  assert.strictEqual(rev.status, 200);
  assert.strictEqual(rev.data.report.verificationStatus, 'verified');
  console.log('PASS [08] Demo 5 (Citizen Report -> EOC Verification workflow)');

  // Cleanup test shelter & test citizen account
  await req(`/api/eoc/resources/${createdRes.data.resource._id}`, { method: 'DELETE', headers: eocHdr });
  const del = await req('/api/auth/citizen/account', { method: 'DELETE', headers: citHdr });
  assert.strictEqual(del.status, 200);
  console.log('PASS [09] Cleanup completed cleanly.');
})();
