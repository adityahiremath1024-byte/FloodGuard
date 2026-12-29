(function () {
  const DIST_CENTERS = {
    Belagavi: [15.8497, 74.4977],
    Cachar: [24.8333, 92.7789],
    Patna: [25.5941, 85.1376],
    Ernakulam: [9.9816, 76.2999],
    Pune: [18.5204, 73.8567]
  };

  let map;
  let layers = {};
  let currentDistrict = 'Belagavi';
  let cachedResources = [];
  let cachedDestinations = [];

  function initMap() {
    map = L.map('citizen-maps-canvas').setView(DIST_CENTERS[currentDistrict], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    layers = {
      flood: L.layerGroup().addTo(map),
      roads: L.layerGroup().addTo(map),
      reports: L.layerGroup().addTo(map),
      me: L.layerGroup().addTo(map),
      resources: L.layerGroup().addTo(map),
      route: L.layerGroup().addTo(map)
    };
  }

  function renderFloodTab(data) {
    layers.flood.clearLayers();
    layers.roads.clearLayers();
    layers.reports.clearLayers();
    layers.me.clearLayers();

    (data.floodObservations || []).forEach((obs) => {
      if (obs.geometry && obs.geometry.coordinates) {
        const polyLayer = L.geoJSON(obs.geometry, {
          style: { color: '#dc2626', fillColor: '#ef4444', fillOpacity: 0.16, weight: 2, dashArray: '5,5' }
        }).bindPopup(
          `<div style="min-width:210px;">
            <b>Potential Flood Extent / Satellite Observation</b><br>
            Source: ${obs.source || 'Sentinel-1'}<br>
            Observed: ${new Date(obs.observationDate).toLocaleString()}<br>
            ${obs.thumbnailUrl ? `<div style="margin-top:6px;"><img src="${obs.thumbnailUrl}" alt="Satellite preview" style="width:100%;max-height:150px;object-fit:contain;border-radius:6px;background:#0b1a14;"></div>` : ''}
            <em style="display:block;margin-top:4px;">Satellite-derived potential flood extent — requires ground verification.</em>
          </div>`
        ).addTo(layers.flood);

        if (obs.thumbnailUrl) {
          const b = polyLayer.getBounds();
          if (b.isValid()) {
            L.imageOverlay(obs.thumbnailUrl, b, { opacity: 0.65 }).addTo(layers.flood);
          }
        }
      }
    });

    (data.roadClosures || []).forEach((rd) => {
      if (rd.geometry && rd.geometry.coordinates) {
        const isBlocked = rd.condition === 'closed' || rd.condition === 'flooded';
        L.geoJSON(rd.geometry, {
          style: { color: isBlocked ? '#b91c1c' : '#d97706', weight: 5, opacity: 0.9 }
        }).bindPopup(
          `<b>${rd.roadName}</b><br>Condition: <b>${rd.condition.toUpperCase()}</b> (${rd.verificationStatus})<br>Last checked: ${new Date(rd.lastCheckedAt).toLocaleString()}`
        ).addTo(layers.roads);
      }
    });

    (data.reports || []).forEach((rep) => {
      if (rep.location && rep.location.coordinates) {
        const [lng, lat] = rep.location.coordinates;
        const verified = rep.verificationStatus === 'verified';
        L.circleMarker([lat, lng], {
          radius: 7,
          color: verified ? '#15803d' : '#d97706',
          fillColor: verified ? '#22c55e' : '#fbbf24',
          fillOpacity: 0.9
        }).bindPopup(
          `<b>${rep.category}</b> (${verified ? 'Verified by EOC' : 'Pending Verification'})<br>${rep.description}<br><small>${new Date(rep.submittedAt).toLocaleString()}</small>`
        ).addTo(layers.reports);
      }
    });

    const center = DIST_CENTERS[currentDistrict] || DIST_CENTERS.Belagavi;
    L.circleMarker(center, { radius: 8, color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.95 })
      .bindPopup(`<b>Reference Location (${currentDistrict})</b>`)
      .addTo(layers.me);

    const metaBox = document.getElementById('flood-meta-box');
    const w = data.weather;
    const obsCount = (data.floodObservations || []).length;
    metaBox.innerHTML = `<strong>${currentDistrict} Telemetry:</strong> ${obsCount} satellite observation(s), ${(data.roadClosures || []).length} road alerts, ${(data.reports || []).length} reports.<br>` +
      (w && w.sourceStatus !== 'unavailable'
        ? `IMD Rainfall: <b>${w.rainfallMm ?? '--'} mm</b> (${w.warningLevel || 'normal'}) • Observed ${w.observedAt ? new Date(w.observedAt).toLocaleTimeString() : 'N/A'}`
        : 'Weather source: <em>Unavailable</em>');
  }

  function renderResourcesTab() {
    layers.resources.clearLayers();
    const typeFilter = document.getElementById('res-type-filter').value;
    const q = (document.getElementById('res-search').value || '').toLowerCase();
    const listEl = document.getElementById('safe-resource-list');

    const filtered = cachedResources.filter((r) => {
      const okType = typeFilter === 'all' || r.resourceType === typeFilter;
      const okQ = !q || (r.resourceName || '').toLowerCase().includes(q) || (r.district || '').toLowerCase().includes(q);
      return okType && okQ;
    });

    listEl.innerHTML = filtered.length ? '' : '<p style="font-size:0.85rem;color:var(--muted);">No EOC-verified resources found for this filter.</p>';

    filtered.forEach((r) => {
      const [lng, lat] = r.location?.coordinates || [74.4977, 15.8497];
      const st = r.operationalStatus || 'operational';
      const pillCls = st === 'operational' ? 'pill-open' : st === 'full' ? 'pill-full' : 'pill-closed';

      L.marker([lat, lng])
        .bindPopup(`<b>${r.resourceName}</b><br>Type: ${r.resourceType}<br>Status: ${st}<br>Occupancy: ${r.currentOccupancy || 0}/${r.capacity || 0}<br>Verified: ${r.lastVerifiedAt ? new Date(r.lastVerifiedAt).toLocaleString() : 'EOC Verified'}`)
        .addTo(layers.resources);

      const card = document.createElement('div');
      card.className = 'res-card';
      card.innerHTML = `
        <div class="res-card-head">
          <strong style="font-size:0.9rem;">${r.resourceName}</strong>
          <span class="pill ${pillCls}">${st}</span>
        </div>
        <div style="font-size:0.8rem;color:var(--muted);margin-bottom:0.45rem;">
          ${r.resourceType} • Occupancy: ${r.currentOccupancy || 0}/${r.capacity || 0} • Ph: ${r.contactNumber || '112'}
        </div>
        ${st === 'operational' ? `<button type="button" class="btn-sm" data-route-dest="${r._id}">Route Here →</button>` : '<span style="font-size:0.78rem;color:#991b1b;font-weight:600;">Not accepting new evacuees</span>'}
      `;
      listEl.appendChild(card);
    });

    listEl.querySelectorAll('[data-route-dest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const destId = btn.getAttribute('data-route-dest');
        switchTab('tab-routes');
        const sel = document.getElementById('route-dest-select');
        if (sel) sel.value = destId;
        runDijkstra();
      });
    });
  }

  async function loadMapData() {
    try {
      const [mapData, destData] = await Promise.all([
        window.FloodGuardAPI.request(`/api/citizen/map?district=${encodeURIComponent(currentDistrict)}`),
        window.FloodGuardAPI.request(`/api/citizen/routes/destinations?district=${encodeURIComponent(currentDistrict)}`)
      ]);
      cachedResources = mapData.resources || [];
      cachedDestinations = destData.destinations || [];
      renderFloodTab(mapData);
      renderResourcesTab();
      populateDestinations();
    } catch (err) {
      document.getElementById('flood-meta-box').textContent = 'Could not load live map telemetry: ' + err.message;
    }
  }

  function populateDestinations() {
    const sel = document.getElementById('route-dest-select');
    sel.innerHTML = '';
    if (!cachedDestinations.length) {
      sel.innerHTML = '<option value="">No operational verified shelter available</option>';
      return;
    }
    cachedDestinations.forEach((d) => {
      const opt = document.createElement('option');
      opt.value = d._id;
      opt.textContent = `${d.resourceName} (${d.resourceType})`;
      sel.appendChild(opt);
    });
  }

  async function getOriginCoords() {
    const mode = document.getElementById('route-origin-mode').value;
    const fallback = DIST_CENTERS[currentDistrict] || DIST_CENTERS.Belagavi;
    if (mode === 'gps' && navigator.geolocation) {
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve([pos.coords.latitude, pos.coords.longitude]),
          () => resolve(fallback),
          { timeout: 5000 }
        );
      });
    }
    return fallback;
  }

  async function runDijkstra() {
    const dest = document.getElementById('route-dest-select').value;
    const mode = document.getElementById('route-mode-select').value;
    const resultBox = document.getElementById('route-result-box');
    const checkedNote = document.getElementById('route-checked-note');
    layers.route.clearLayers();

    if (!dest) {
      resultBox.innerHTML = '<div class="notice-box notice-err">No operational destination selected. Full or closed shelters cannot be routed.</div>';
      return;
    }

    const [lat, lng] = await getOriginCoords();
    try {
      const data = await window.FloodGuardAPI.request('/api/citizen/routes/calculate', {
        method: 'POST',
        body: { district: currentDistrict, lat, lng, dest, mode }
      });

      checkedNote.textContent = `Road data last checked at: ${data.lastCheckedAt ? new Date(data.lastCheckedAt).toLocaleString() : new Date().toLocaleString()}`;

      if (!data.usableRouteFound) {
        resultBox.innerHTML = `<div class="notice-box notice-err"><strong>No usable route found.</strong><br>${data.message || 'Confirmed road closures block all available paths.'}</div>`;
        return;
      }

      const latLngs = (data.pathCoordinates || []).map((c) => [c[1], c[0]]);
      if (latLngs.length >= 2) {
        const line = L.polyline(latLngs, { color: mode === 'safest' ? '#12803f' : '#2563eb', weight: 6, opacity: 0.9 }).addTo(layers.route);
        map.fitBounds(line.getBounds(), { padding: [40, 40] });
      }

      const stepsHtml = (data.segments || []).map((s) => `<li>${s.roadName || 'Road segment'} — ${Math.round(s.distanceMeters || 0)} m (${s.condition || 'open'})</li>`).join('');
      resultBox.innerHTML = `
        <div class="notice-box notice-ok">
          <strong>Route Calculated (${mode.toUpperCase()})</strong><br>
          Destination: ${data.destination?.resourceName || 'Verified Shelter'}<br>
          Distance: <b>${((data.totalDistanceMeters || 0) / 1000).toFixed(2)} km</b> • Est. ${Math.ceil((data.totalTravelTimeSeconds || 0) / 60)} mins<br>
          <small>Shortest/calculated route avoids confirmed closed roads; always follow on-ground EOC guidance.</small>
          ${stepsHtml ? `<ol class="step-ol">${stepsHtml}</ol>` : ''}
        </div>
      `;
    } catch (err) {
      resultBox.innerHTML = `<div class="notice-box notice-err">${err.message}</div>`;
    }
  }

  function switchTab(tabId) {
    document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabId));
    document.querySelectorAll('.tab-panel').forEach((p) => { p.style.display = p.id === tabId ? 'block' : 'none'; });
    setTimeout(() => map && map.invalidateSize(), 120);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMap();
    loadMapData();

    document.querySelectorAll('.subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    document.getElementById('maps-district').addEventListener('change', (e) => {
      currentDistrict = e.target.value;
      map.setView(DIST_CENTERS[currentDistrict] || DIST_CENTERS.Belagavi, 13);
      loadMapData();
    });

    const toggleMap = { 'lyr-flood': 'flood', 'lyr-roads': 'roads', 'lyr-reports': 'reports', 'lyr-me': 'me' };
    Object.keys(toggleMap).forEach((id) => {
      document.getElementById(id).addEventListener('change', (e) => {
        const lyr = layers[toggleMap[id]];
        if (e.target.checked) lyr.addTo(map);
        else map.removeLayer(lyr);
      });
    });

    document.getElementById('res-type-filter').addEventListener('change', renderResourcesTab);
    document.getElementById('res-search').addEventListener('input', renderResourcesTab);
    document.getElementById('calc-dijkstra-btn').addEventListener('click', runDijkstra);

    const logoutBtn = document.getElementById('maps-logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', () => { if (window.FloodGuardAPI) window.FloodGuardAPI.clearAuth(); });

    if (window.FloodGuardAPI) {
      window.FloodGuardAPI.connectSocket({
        'resource:updated': loadMapData,
        'road:updated': () => { loadMapData(); if (document.getElementById('tab-routes').style.display !== 'none') runDijkstra(); },
        'flood:observation-published': loadMapData,
        'report:status-updated': loadMapData
      });
    }
  });
})();
