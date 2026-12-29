// ========================================================
// FloodGuard - Page 2: Geographical & Flood Monitoring
// 10 Separate Map Layers + Planet/Sentinel-1 + IMD + CWC + Socket.IO
// ========================================================

(function () {
  'use strict';

  let map = null;
  const layers = {};
  let customDrawLayer = null;
  let isDrawing = false;
  let drawPoints = [];
  let drawnBoundaryGeoJSON = null;

  let currentDistrict = 'Belagavi';
  let currentAreaId = '';
  let monitoringActive = true;
  let riverStations = [];

  function fmt(dt) {
    if (!dt) return 'Unavailable';
    const d = new Date(dt);
    return Number.isNaN(d.getTime()) ? 'Unavailable' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function polyToLatLng(geojson) {
    if (!geojson?.coordinates?.[0]) return [];
    return geojson.coordinates[0].map(([lng, lat]) => [lat, lng]);
  }

  function initMap() {
    map = L.map('mon-map', { center: [15.8497, 74.4977], zoom: 13 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap | Sentinel-1 | IMD | CWC'
    }).addTo(map);

    [
      'boundary',
      'satellite',
      'rainfall',
      'weather',
      'rivers',
      'pendingReports',
      'verifiedReports',
      'registeredHomes',
      'sharedGps',
      'emergency',
      'resources'
    ].forEach((k) => {
      layers[k] = L.layerGroup().addTo(map);
    });
    customDrawLayer = L.layerGroup().addTo(map);

    document.querySelectorAll('.layer-chip input[data-layer]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const key = cb.getAttribute('data-layer');
        if (cb.checked) map.addLayer(layers[key]);
        else map.removeLayer(layers[key]);
      });
    });

    // Custom AOI drawing handlers
    map.on('click', (e) => {
      if (!isDrawing) return;
      drawPoints.push([e.latlng.lat, e.latlng.lng]);
      customDrawLayer.clearLayers();
      if (drawPoints.length >= 3) {
        L.polygon(drawPoints, { color: '#9d5d02', fillOpacity: 0.18, weight: 2.5 }).addTo(customDrawLayer);
      } else {
        L.polyline(drawPoints, { color: '#9d5d02', weight: 2 }).addTo(customDrawLayer);
      }
      drawPoints.forEach((p) => L.circleMarker(p, { radius: 4, color: '#9d5d02' }).addTo(customDrawLayer));
    });

    map.on('dblclick', async () => {
      if (!isDrawing || drawPoints.length < 3) return;
      isDrawing = false;
      document.getElementById('draw-banner').style.display = 'none';
      document.getElementById('btn-clear-aoi').style.display = 'inline-block';
      map.getContainer().style.cursor = '';

      const ring = drawPoints.map(([lat, lng]) => [Number(lng.toFixed(5)), Number(lat.toFixed(5))]);
      ring.push(ring[0]);
      drawnBoundaryGeoJSON = { type: 'Polygon', coordinates: [ring] };

      const areaName = prompt('Name this custom AOI boundary:', `${currentDistrict} Custom AOI`) || `${currentDistrict} Custom AOI`;
      try {
        const { area } = await window.FloodGuardAPI.request('/api/eoc/monitoring/areas', {
          method: 'POST',
          body: JSON.stringify({ areaName, boundary: drawnBoundaryGeoJSON })
        });
        if (area?._id) {
          currentAreaId = area._id;
          await loadAreas();
        }
      } catch (err) {}
    });
  }

  async function loadAreas() {
    const sel = document.getElementById('mon-area');
    try {
      const { areas } = await window.FloodGuardAPI.request('/api/eoc/monitoring-areas?district=' + encodeURIComponent(currentDistrict));
      if (areas && areas.length > 0) {
        sel.innerHTML = areas.map((a) => `<option value="${a._id}">${a.areaName}</option>`).join('');
        if (!currentAreaId) currentAreaId = areas[0]._id;
        sel.value = currentAreaId;
      }
    } catch (e) {}
  }

  async function loadAllMonitoringData() {
    const qs = `?district=${encodeURIComponent(currentDistrict)}${currentAreaId ? '&areaId=' + encodeURIComponent(currentAreaId) : ''}`;
    try {
      const [monData, mapData] = await Promise.all([
        window.FloodGuardAPI.request('/api/eoc/monitoring' + qs),
        window.FloodGuardAPI.request('/api/eoc/dashboard/map' + qs)
      ]);
      renderMapLayers(monData, mapData);
      renderSidePanels(monData, mapData);
    } catch (err) {
      // Offline / unauthenticated fallback
      const fallbackMon = {
        floodObservations: [
          {
            source: 'Sentinel-1 / Google Earth Engine',
            observationDate: new Date(Date.now() - 3600000 * 3),
            processingDate: new Date(Date.now() - 3600000 * 2.3),
            floodAreaSqKm: 14.6,
            analysisStatus: 'completed',
            verificationStatus: 'potential_satellite',
            geometry: {
              type: 'Polygon',
              coordinates: [[[74.475, 15.828], [74.495, 15.828], [74.495, 15.852], [74.475, 15.852], [74.475, 15.828]]]
            }
          }
        ],
        weather: {
          provider: 'IMD',
          rainfallMm: 74.2,
          warningLevel: 'orange',
          forecastData: [{ expectedMm: 95 }],
          observedAt: new Date(Date.now() - 1800000),
          validUntil: new Date(Date.now() + 86400000),
          sourceStatus: 'available'
        },
        rivers: [
          {
            riverName: 'Ghataprabha',
            stationName: 'Gokak Falls',
            waterLevel: 586.4,
            dangerLevel: 587.2,
            discharge: 34500,
            trend: 'rising',
            provider: 'CWC',
            observedAt: new Date(Date.now() - 2400000)
          }
        ]
      };
      const fallbackMap = {
        districtBoundary: { type: 'Polygon', coordinates: [[[74.44, 15.80], [74.56, 15.80], [74.56, 15.90], [74.44, 15.90], [74.44, 15.80]]] },
        registeredCitizenLocations: [{ name: 'Aditya Patil', coordinates: [74.4977, 15.8497], addressLabel: 'Tilakwadi' }],
        currentSharedLocations: [{ name: 'Aditya Patil', coordinates: [74.495, 15.848], capturedAt: new Date() }],
        emergencyAssistanceLocations: [{ name: 'Aditya Patil', coordinates: [74.4952, 15.8482], priority: 'critical', description: 'Water ~3.2 ft' }],
        resources: [{ resourceName: 'Govt Model High School Shelter', resourceType: 'shelter', operationalStatus: 'operational', location: { coordinates: [74.508, 15.856] } }],
        reports: [{ category: 'road_flooding', description: 'Tilakwadi 3rd Cross waterlogged', verificationStatus: 'pending', submittedAt: new Date(), location: { coordinates: [74.499, 15.845] } }]
      };
      renderMapLayers(fallbackMon, fallbackMap);
      renderSidePanels(fallbackMon, fallbackMap);
    }
  }

  function renderMapLayers(monData, mapData) {
    Object.values(layers).forEach((g) => g.clearLayers());

    if (mapData.districtBoundary) {
      L.polygon(polyToLatLng(mapData.districtBoundary), { color: '#0d3824', weight: 2, fillOpacity: 0.02, dashArray: '6,4' }).addTo(layers.boundary);
    }
    if (mapData.monitoringAreaBoundary) {
      const p = L.polygon(polyToLatLng(mapData.monitoringAreaBoundary), { color: '#9d5d02', weight: 2, fillOpacity: 0.04 }).addTo(layers.boundary);
      map.fitBounds(p.getBounds(), { padding: [20, 20] });
    }

    // 1. Satellite Flood Extent
    (monData.floodObservations || []).forEach((obs) => {
      L.polygon(polyToLatLng(obs.geometry), { color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.36, weight: 2 })
        .bindPopup(`<strong>Satellite Potential Flood Extent</strong><br>Source: ${obs.source}<br>Observed: ${fmt(obs.observationDate)}<br>Processed: ${fmt(obs.processingDate)}<br>Status: ${obs.verificationStatus}`)
        .addTo(layers.satellite);
    });

    // 2 & 3. Rainfall & Weather Warning overlays
    if (monData.weather && monData.weather.sourceStatus !== 'unavailable') {
      L.circle([15.852, 74.50], { radius: 2200, color: '#0284c7', fillColor: '#38bdf8', fillOpacity: 0.12, weight: 1 })
        .bindPopup(`<strong>IMD Rainfall</strong><br>${monData.weather.rainfallMm} mm (24h)<br>Observed: ${fmt(monData.weather.observedAt)}`)
        .addTo(layers.rainfall);

      L.circle([15.845, 74.49], { radius: 3200, color: '#d97706', fillOpacity: 0.05, dashArray: '4,4', weight: 1.5 })
        .bindPopup(`<strong>IMD Weather Warning</strong><br>Level: ${(monData.weather.warningLevel || 'none').toUpperCase()}<br>Valid until: ${fmt(monData.weather.validUntil)}`)
        .addTo(layers.weather);
    }

    // 4. Rivers (CWC)
    (monData.rivers || []).forEach((r) => {
      L.circleMarker([15.868, 74.52], { radius: 8, color: '#ffffff', fillColor: '#0284c7', fillOpacity: 1, weight: 2 })
        .bindPopup(`<strong>CWC Station: ${r.stationName}</strong><br>River: ${r.riverName}<br>Level: ${r.waterLevel}m (Danger: ${r.dangerLevel}m)<br>Observed: ${fmt(r.observedAt)}`)
        .addTo(layers.rivers);
    });

    // 5 & 6. Pending vs Verified Community Reports
    (mapData.reports || []).forEach((rep) => {
      const [lng, lat] = rep.location.coordinates;
      const isPending = rep.verificationStatus === 'pending';
      const targetLayer = isPending ? layers.pendingReports : layers.verifiedReports;
      L.circleMarker([lat, lng], {
        radius: 7,
        color: isPending ? '#d97706' : '#15803d',
        fillColor: '#ffffff',
        fillOpacity: 1,
        weight: 2.5
      })
        .bindPopup(`<strong>${isPending ? 'Pending Report (Internal EOC)' : 'Verified Report'}</strong><br>${rep.category}: ${rep.description}<br>Submitted: ${fmt(rep.submittedAt)}`)
        .addTo(targetLayer);
    });

    // 7, 8, 9. Citizen Locations (Registered, Shared GPS, Emergency)
    (mapData.registeredCitizenLocations || []).forEach((l) => {
      const [lng, lat] = l.coordinates;
      L.circleMarker([lat, lng], { radius: 6, color: '#1d4ed8', fillColor: '#60a5fa', fillOpacity: 0.9, weight: 2 })
        .bindPopup(`<strong>Registered Home</strong><br>${l.name}<br>${l.addressLabel || ''}`)
        .addTo(layers.registeredHomes);
    });
    (mapData.currentSharedLocations || []).forEach((l) => {
      const [lng, lat] = l.coordinates;
      L.circleMarker([lat, lng], { radius: 7, color: '#15803d', fillColor: '#22c55e', fillOpacity: 0.95, weight: 2 })
        .bindPopup(`<strong>Shared GPS</strong><br>${l.name}<br>Captured: ${fmt(l.capturedAt)}`)
        .addTo(layers.sharedGps);
    });
    (mapData.emergencyAssistanceLocations || []).forEach((r) => {
      const [lng, lat] = r.coordinates;
      L.circleMarker([lat, lng], { radius: 9, color: '#ffffff', fillColor: '#b3261e', fillOpacity: 1, weight: 2 })
        .bindPopup(`<strong>Emergency Assistance</strong><br>${r.name}<br>${r.description}`)
        .addTo(layers.emergency);
    });

    // 10. Resources
    (mapData.resources || []).forEach((res) => {
      const [lng, lat] = res.location.coordinates;
      L.circleMarker([lat, lng], { radius: 7, color: '#ffffff', fillColor: '#0d3824', fillOpacity: 0.95, weight: 2 })
        .bindPopup(`<strong>${res.resourceName}</strong><br>${res.resourceType} • ${res.operationalStatus}`)
        .addTo(layers.resources);
    });
  }

  function renderSidePanels(monData, mapData) {
    const latestObs = (monData.floodObservations || [])[0];
    if (latestObs) {
      document.getElementById('obs-source').textContent = latestObs.source;
      document.getElementById('obs-date').textContent = fmt(latestObs.observationDate);
      document.getElementById('obs-proc').textContent = fmt(latestObs.processingDate);
      document.getElementById('obs-area').textContent = `${latestObs.floodAreaSqKm} sq km`;
      document.getElementById('obs-analysis').textContent = latestObs.analysisStatus;
      document.getElementById('obs-verify').textContent = latestObs.verificationStatus;
    }

    const w = monData.weather;
    if (!w || w.sourceStatus === 'unavailable') {
      document.getElementById('imd-freshness').textContent = 'Data Unavailable';
      document.getElementById('imd-freshness').className = 'status-pill warn';
      document.getElementById('imd-rain').textContent = 'Unavailable';
    } else {
      document.getElementById('imd-freshness').textContent = 'Verified';
      document.getElementById('imd-source').textContent = w.provider || 'IMD';
      document.getElementById('imd-rain').textContent = `${w.rainfallMm ?? 0} mm`;
      document.getElementById('imd-warn').textContent = (w.warningLevel || 'none').toUpperCase();
      document.getElementById('imd-forecast').textContent = w.forecastData?.[0]?.expectedMm
        ? `${w.forecastData[0].expectedMm} mm expected`
        : 'Normal monsoon';
      document.getElementById('imd-obs-time').textContent = fmt(w.observedAt);
      document.getElementById('imd-valid-time').textContent = fmt(w.validUntil);
    }

    riverStations = monData.rivers || [];
    const rSel = document.getElementById('cwc-station-select');
    if (riverStations.length > 0) {
      rSel.innerHTML = riverStations.map((r, i) => `<option value="${i}">${r.riverName} — ${r.stationName}</option>`).join('');
      showRiverStation(0);
    }

    const commList = document.getElementById('community-feed-list');
    commList.innerHTML = '';
    (mapData.reports || []).forEach((rep) => {
      const div = document.createElement('div');
      div.className = 'comm-item';
      div.innerHTML = `
        <div style="display:flex;justify-content:space-between;">
          <strong>${rep.category}</strong>
          <span class="status-pill ${rep.verificationStatus === 'verified' ? 'ok' : 'warn'}">${rep.verificationStatus}</span>
        </div>
        <div>${rep.description}</div>
        <small style="color:#5c6b63;">Submitted: ${fmt(rep.submittedAt)}</small>
      `;
      div.addEventListener('click', () => {
        const [lng, lat] = rep.location.coordinates;
        map.setView([lat, lng], 15);
      });
      commList.appendChild(div);
    });
  }

  function showRiverStation(idx) {
    const r = riverStations[idx];
    if (!r) return;
    document.getElementById('cwc-source').textContent = r.provider || 'CWC';
    document.getElementById('cwc-river').textContent = `${r.riverName} (${r.stationName})`;
    document.getElementById('cwc-level').textContent = `${r.waterLevel} m`;
    document.getElementById('cwc-danger').textContent = `${r.dangerLevel} m`;
    document.getElementById('cwc-trend').textContent = `${r.discharge || 0} cusecs (${r.trend})`;
    document.getElementById('cwc-obs-time').textContent = fmt(r.observedAt);
  }

  async function searchSatellite() {
    const startDate = document.getElementById('sat-start').value;
    const endDate = document.getElementById('sat-end').value;
    const list = document.getElementById('sat-scenes-list');
    const meta = document.getElementById('sat-search-meta');
    meta.textContent = 'Searching Planet / Sentinel-1 catalog…';

    if (!window.FloodGuardAPI.getToken()) {
      meta.innerHTML = 'Authentication required. <a href="eoc-login.html" style="color:#8a5a00;font-weight:700;text-decoration:underline;">Sign in at EOC Login (Demo buttons available)</a>';
      return;
    }

    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/satellite/search', {
        method: 'POST',
        body: JSON.stringify({
          district: currentDistrict,
          areaId: currentAreaId || undefined,
          startDate,
          endDate,
          geometry: drawnBoundaryGeoJSON || undefined
        })
      });

      meta.textContent = `${res.source} — ${res.scenes.length} scenes found`;
      window._lastSatScenes = res.scenes || [];
      list.innerHTML = res.scenes
        .map(
          (s, idx) => `
          <div class="scene-item" style="display:flex;gap:10px;align-items:center;justify-content:space-between;">
            <div style="display:flex;gap:10px;align-items:center;min-width:0;">
              ${s.thumbnailProxyUrl ? `<img src="${s.thumbnailProxyUrl}" alt="${s.sceneId}" style="width:52px;height:52px;border-radius:8px;object-fit:cover;border:1px solid #d5dfd9;flex:none;" onerror="this.style.display='none'">` : ''}
              <div style="min-width:0;">
                <strong style="display:block;overflow:hidden;text-overflow:ellipsis;">${s.sceneId}</strong>
                <span>${s.satellite} • ${fmt(s.acquiredAt)}</span>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px;flex:none;">
              <button type="button" class="table-btn secondary" data-preview-scene="${idx}" style="font-size:0.72rem;padding:4px 8px;">Preview Map</button>
              <button type="button" class="table-btn primary" data-publish-scene="${idx}" style="font-size:0.72rem;padding:4px 8px;">Publish to Citizens</button>
            </div>
          </div>`
        )
        .join('');

      list.querySelectorAll('[data-preview-scene]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const s = window._lastSatScenes[Number(btn.getAttribute('data-preview-scene'))];
          if (!s || !s.geometry) return;
          layers.satellite.clearLayers();
          const layer = L.geoJSON(s.geometry, { style: { color: '#2563eb', weight: 2.5, fillOpacity: 0.08 } })
            .bindPopup(
              `<div style="min-width:210px;">
                <b>${s.sceneId}</b><br>
                <small>${s.satellite} • ${fmt(s.acquiredAt)}</small>
                ${s.thumbnailProxyUrl ? `<div style="margin-top:6px;"><img src="${s.thumbnailProxyUrl}" alt="${s.sceneId}" style="width:100%;max-height:160px;object-fit:contain;border-radius:6px;background:#0b1a14;"></div>` : ''}
              </div>`
            )
            .addTo(layers.satellite);
          const bounds = layer.getBounds();
          if (s.thumbnailProxyUrl && bounds.isValid()) {
            L.imageOverlay(s.thumbnailProxyUrl, bounds, { opacity: 0.65 }).addTo(layers.satellite);
          }
          if (bounds.isValid()) map.fitBounds(bounds, { padding: [30, 30] });
          layer.openPopup();
          meta.textContent = `Previewing ${s.sceneId} on map`;
        });
      });

      list.querySelectorAll('[data-publish-scene]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const s = window._lastSatScenes[Number(btn.getAttribute('data-publish-scene'))];
          if (!s) return;
          btn.disabled = true;
          btn.textContent = 'Publishing…';
          try {
            const pub = await window.FloodGuardAPI.request('/api/eoc/satellite/publish', {
              method: 'POST',
              body: JSON.stringify({
                district: currentDistrict,
                areaId: currentAreaId || undefined,
                sceneId: s.sceneId,
                satellite: s.satellite,
                itemType: s.itemType || 'PSScene',
                acquiredAt: s.acquiredAt,
                geometry: s.geometry,
                thumbnailUrl: s.thumbnailProxyUrl
              })
            });
            meta.textContent = pub.message || 'Published to citizens!';
            await loadAllMonitoringData();
          } catch (err) {
            alert(err.message);
          } finally {
            btn.disabled = false;
            btn.textContent = 'Publish to Citizens';
          }
        });
      });

      const preSel = document.getElementById('pre-scene-select');
      const postSel = document.getElementById('post-scene-select');
      const opts = res.scenes.map((s) => `<option value="${s.sceneId}">${s.sceneId}</option>`).join('');
      preSel.innerHTML = opts;
      postSel.innerHTML = opts;
      if (res.scenes.length > 1) postSel.selectedIndex = res.scenes.length - 1;
      document.getElementById('sar-compare-box').style.display = 'flex';
    } catch (err) {
      if (String(err.message).toLowerCase().includes('authentication')) {
        meta.innerHTML = `${err.message} — <a href="eoc-login.html" style="color:#8a5a00;font-weight:700;text-decoration:underline;">Go to EOC Login</a>`;
      } else {
        meta.textContent = err.message;
      }
    }
  }

  async function analyzeSatellite() {
    const preSceneId = document.getElementById('pre-scene-select').value;
    const postSceneId = document.getElementById('post-scene-select').value;
    try {
      await window.FloodGuardAPI.request('/api/eoc/satellite/analyze', {
        method: 'POST',
        body: JSON.stringify({
          district: currentDistrict,
          areaId: currentAreaId || undefined,
          preSceneId,
          postSceneId,
          boundary: drawnBoundaryGeoJSON || undefined
        })
      });
      await loadAllMonitoringData();
    } catch (err) {
      alert(err.message);
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const now = new Date();
    document.getElementById('sat-end').value = now.toISOString().slice(0, 10);
    document.getElementById('sat-start').value = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);

    setInterval(() => {
      const el = document.getElementById('telemetry-clock');
      if (el) el.textContent = 'LIVE • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST';
    }, 1000);

    initMap();
    await loadAreas();
    await loadAllMonitoringData();

    document.querySelectorAll('.deck-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.deck-tab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.deck-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('deck-' + btn.getAttribute('data-deck')).classList.add('active');
      });
    });

    document.getElementById('mon-district').addEventListener('change', async (e) => {
      currentDistrict = e.target.value;
      currentAreaId = '';
      await loadAreas();
      await loadAllMonitoringData();
    });

    document.getElementById('mon-area').addEventListener('change', async (e) => {
      currentAreaId = e.target.value;
      await loadAllMonitoringData();
    });

    document.getElementById('cwc-station-select').addEventListener('change', (e) => {
      showRiverStation(Number(e.target.value));
    });

    document.getElementById('btn-draw-aoi').addEventListener('click', () => {
      isDrawing = true;
      drawPoints = [];
      customDrawLayer.clearLayers();
      document.getElementById('draw-banner').style.display = 'flex';
      map.getContainer().style.cursor = 'crosshair';
    });

    document.getElementById('btn-cancel-draw').addEventListener('click', () => {
      isDrawing = false;
      drawPoints = [];
      customDrawLayer.clearLayers();
      document.getElementById('draw-banner').style.display = 'none';
      map.getContainer().style.cursor = '';
    });

    document.getElementById('btn-clear-aoi').addEventListener('click', () => {
      drawnBoundaryGeoJSON = null;
      customDrawLayer.clearLayers();
      document.getElementById('btn-clear-aoi').style.display = 'none';
    });

    document.getElementById('btn-start-mon').addEventListener('click', async () => {
      monitoringActive = true;
      document.getElementById('mon-status-pill').textContent = 'ACTIVE';
      try {
        await window.FloodGuardAPI.request('/api/eoc/monitoring/start', {
          method: 'POST',
          body: JSON.stringify({ district: currentDistrict, areaId: currentAreaId || undefined, boundary: drawnBoundaryGeoJSON || undefined })
        });
      } catch (e) {}
      await loadAllMonitoringData();
    });

    document.getElementById('btn-stop-mon').addEventListener('click', async () => {
      monitoringActive = false;
      document.getElementById('mon-status-pill').textContent = 'PAUSED';
      try {
        await window.FloodGuardAPI.request('/api/eoc/monitoring/stop', {
          method: 'POST',
          body: JSON.stringify({ district: currentDistrict, areaId: currentAreaId || undefined })
        });
      } catch (e) {}
    });

    const histModal = document.getElementById('history-modal');
    document.getElementById('btn-history-mon').addEventListener('click', async () => {
      const body = document.getElementById('history-modal-body');
      try {
        const { areas, observations } = await window.FloodGuardAPI.request('/api/eoc/monitoring/history');
        body.innerHTML =
          '<h4>Saved AOIs</h4>' +
          (areas || []).map((a) => `<p>${a.areaName} (${a.monitoringStatus})</p>`).join('') +
          '<h4 style="margin-top:0.8rem;">Satellite Observations</h4>' +
          (observations || []).map((o) => `<p>${o.source} — ${o.floodAreaSqKm} sq km (${o.verificationStatus})</p>`).join('');
      } catch (e) {
        body.innerHTML = '<p>Sign in with EOC credentials to load persisted MongoDB history.</p>';
      }
      histModal.style.display = 'flex';
    });
    document.getElementById('close-history-btn').addEventListener('click', () => (histModal.style.display = 'none'));
    document.getElementById('ok-history-btn').addEventListener('click', () => (histModal.style.display = 'none'));

    document.getElementById('btn-sat-search').addEventListener('click', searchSatellite);
    document.getElementById('btn-sat-analyze').addEventListener('click', analyzeSatellite);

    if (typeof window.io === 'function') {
      const socket = window.io({ auth: { token: window.FloodGuardAPI.getToken() } });
      socket.on('connect', () => socket.emit('eoc:subscribe', { district: currentDistrict, areaId: currentAreaId }));
      socket.on('dashboard:refresh', () => {
        if (monitoringActive) loadAllMonitoringData();
      });
    }
  });
})();
