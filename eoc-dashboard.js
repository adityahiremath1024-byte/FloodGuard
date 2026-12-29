// ========================================================
// FloodGuard - EOC Command Overview (Connected + Socket.IO)
// Blueprint Sections: 4.2, 7.1, 8.1, 10.10
// ========================================================

(function () {
  'use strict';

  const FALLBACK_DATA = {
    summary: {
      district: 'Belagavi',
      monitoringStatus: 'active',
      lastFloodObservationAt: new Date(Date.now() - 3600000 * 3).toISOString(),
      lastUpdatedAt: new Date().toISOString(),
      stats: {
        registeredCitizens: 1,
        potentiallyExposedLocations: 1,
        currentSharedLocations: 1,
        activeAssistanceRequests: 1,
        citizensContacted: 1,
        situationUnconfirmed: 0
      },
      operationalOverview: {
        operationalResources: 2,
        fullOrClosedResources: 0,
        pendingReports: 0,
        activeRequests: 1
      },
      sourceStatuses: {
        satellite: { status: 'unverified', source: 'Sentinel-1 / GEE' },
        weather: { status: 'verified', source: 'IMD' },
        river: { status: 'verified', source: 'CWC' }
      }
    },
    map: {
      district: 'Belagavi',
      districtBoundary: {
        type: 'Polygon',
        coordinates: [[[74.44, 15.80], [74.56, 15.80], [74.56, 15.90], [74.44, 15.90], [74.44, 15.80]]]
      },
      monitoringAreaBoundary: {
        type: 'Polygon',
        coordinates: [[[74.47, 15.82], [74.52, 15.82], [74.52, 15.87], [74.47, 15.87], [74.47, 15.82]]]
      },
      floodObservations: [
        {
          source: 'Sentinel-1 / Google Earth Engine',
          verificationStatus: 'potential_satellite',
          geometry: {
            type: 'Polygon',
            coordinates: [[[74.475, 15.828], [74.495, 15.828], [74.495, 15.852], [74.475, 15.852], [74.475, 15.828]]]
          }
        }
      ],
      registeredCitizenLocations: [
        { name: 'Aditya Patil', coordinates: [74.4977, 15.8497], addressLabel: 'Plot 42, 2nd Cross, Tilakwadi' }
      ],
      currentSharedLocations: [
        { name: 'Aditya Patil', coordinates: [74.495, 15.848], capturedAt: new Date(Date.now() - 600000).toISOString(), isStale: false }
      ],
      emergencyAssistanceLocations: [
        {
          id: 'demo-req-1',
          name: 'Aditya Patil',
          mobile: '+91 98450 12345',
          coordinates: [74.4952, 15.8482],
          priority: 'critical',
          requestStatus: 'received',
          peopleAffected: 4,
          description: 'Water reached ~3.2 ft; 4 family members on 1st floor terrace.'
        }
      ],
      resources: [
        {
          resourceName: 'Government Model High School Shelter',
          resourceType: 'shelter',
          operationalStatus: 'operational',
          capacity: 250,
          currentOccupancy: 110,
          location: { coordinates: [74.508, 15.856] }
        }
      ],
      reports: []
    },
    activity: {
      activity: [
        {
          type: 'emergency_request',
          title: 'Emergency Request (CRITICAL) — Aditya Patil',
          detail: 'Water reached ~3.2 ft on ground floor; 4 family members on terrace.',
          timestamp: new Date().toISOString()
        },
        {
          type: 'eoc_alert',
          title: 'EOC Update: Ghataprabha Controlled Discharge',
          detail: 'Discharge increased to 34,500 cusecs. Relocate to high ground.',
          timestamp: new Date(Date.now() - 1800000).toISOString()
        }
      ]
    }
  };

  let map = null;
  const layerGroups = {};
  let currentDistrict = 'Belagavi';
  let currentAreaId = '';
  let currentStatusFilter = 'all';
  let cachedRequests = [];
  let selectedTicketId = null;

  function formatTime(iso) {
    if (!iso) return 'No data available';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'No data available';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' IST';
  }

  function geoPolygonToLatLngs(geojson) {
    if (!geojson || !geojson.coordinates || !geojson.coordinates[0]) return [];
    // GeoJSON is [lng, lat] -> Leaflet expects [lat, lng]
    return geojson.coordinates[0].map(([lng, lat]) => [lat, lng]);
  }

  function initMap() {
    map = L.map('eoc-mini-map', { center: [15.8497, 74.4977], zoom: 13 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap | FloodGuard EOC'
    }).addTo(map);

    ['boundary', 'flood', 'home', 'gps', 'sos', 'res', 'rep'].forEach((k) => {
      layerGroups[k] = L.layerGroup().addTo(map);
    });

    const toggleMap = {
      'lyr-flood': 'flood',
      'lyr-home': 'home',
      'lyr-gps': 'gps',
      'lyr-sos': 'sos',
      'lyr-res': 'res',
      'lyr-rep': 'rep'
    };

    Object.entries(toggleMap).forEach(([id, key]) => {
      const cb = document.getElementById(id);
      if (!cb) return;
      cb.addEventListener('change', () => {
        if (cb.checked) map.addLayer(layerGroups[key]);
        else map.removeLayer(layerGroups[key]);
      });
    });
  }

  function renderSummary(data) {
    const s = data.stats || {};
    document.getElementById('kpi-registered').textContent = s.registeredCitizens ?? 0;
    document.getElementById('kpi-overlapping').textContent = s.potentiallyExposedLocations ?? 0;
    document.getElementById('kpi-shared-gps').textContent = s.currentSharedLocations ?? 0;
    document.getElementById('kpi-sos-count').textContent = s.activeAssistanceRequests ?? 0;
    document.getElementById('kpi-contacted').textContent = s.citizensContacted ?? 0;
    document.getElementById('kpi-unconfirmed').textContent = s.situationUnconfirmed ?? 0;

    const ov = data.operationalOverview || {};
    document.getElementById('ov-res-open').textContent = ov.operationalResources ?? 0;
    document.getElementById('ov-res-closed').textContent = ov.fullOrClosedResources ?? 0;
    document.getElementById('ov-reports-pending').textContent = ov.pendingReports ?? 0;
    document.getElementById('ov-req-active').textContent = ov.activeRequests ?? 0;

    document.getElementById('ctrl-monitoring-status').textContent =
      (data.monitoringStatus || 'active').toUpperCase();
    document.getElementById('ctrl-last-flood-time').textContent = formatTime(data.lastFloodObservationAt);
    document.getElementById('ctrl-last-updated-time').textContent = formatTime(data.lastUpdatedAt);

    renderSourceStatuses(data.sourceStatuses);
  }

  function renderSourceStatuses(statuses) {
    if (!statuses) return;
    const labels = {
      verified: 'Data Verified',
      unverified: 'Unverified (Potential)',
      outdated: 'Data Outdated',
      unavailable: 'Data Source Unavailable',
      no_data: 'No Data Available'
    };

    const mapId = {
      satellite: 'src-satellite',
      weather: 'src-weather',
      river: 'src-river'
    };

    Object.entries(mapId).forEach(([key, elId]) => {
      const box = document.getElementById(elId);
      const info = statuses[key];
      if (!box || !info) return;
      const badge = box.querySelector('.src-badge');
      badge.className = 'src-badge ' + (info.status || 'no_data');
      badge.textContent = labels[info.status] || 'No Data Available';
    });
  }

  function renderMap(data) {
    if (!map) return;
    Object.values(layerGroups).forEach((g) => g.clearLayers());

    if (data.districtBoundary) {
      L.polygon(geoPolygonToLatLngs(data.districtBoundary), {
        color: '#0d3824',
        weight: 2,
        fillOpacity: 0.03,
        dashArray: '6, 4'
      }).addTo(layerGroups.boundary);
    }

    if (data.monitoringAreaBoundary) {
      const poly = L.polygon(geoPolygonToLatLngs(data.monitoringAreaBoundary), {
        color: '#9d5d02',
        weight: 2,
        fillOpacity: 0.05
      }).addTo(layerGroups.boundary);
      map.fitBounds(poly.getBounds(), { padding: [20, 20] });
    }

    (data.floodObservations || []).forEach((obs) => {
      L.polygon(geoPolygonToLatLngs(obs.geometry), {
        color: '#1d4ed8',
        fillColor: '#3b82f6',
        fillOpacity: 0.35,
        weight: 1.5
      })
        .bindPopup(`<strong>${obs.source}</strong><br>Status: ${obs.verificationStatus}`)
        .addTo(layerGroups.flood);
    });

    (data.registeredCitizenLocations || []).forEach((loc) => {
      const [lng, lat] = loc.coordinates;
      L.circleMarker([lat, lng], {
        radius: 6,
        color: '#1d4ed8',
        fillColor: '#60a5fa',
        fillOpacity: 0.9,
        weight: 2
      })
        .bindPopup(`<strong>Registered Home</strong><br>${loc.name}<br>${loc.addressLabel || ''}`)
        .addTo(layerGroups.home);
    });

    (data.currentSharedLocations || []).forEach((loc) => {
      const [lng, lat] = loc.coordinates;
      L.circleMarker([lat, lng], {
        radius: 7,
        color: loc.isStale ? '#d97706' : '#15803d',
        fillColor: loc.isStale ? '#fbbf24' : '#22c55e',
        fillOpacity: 0.95,
        weight: 2
      })
        .bindPopup(
          `<strong>Shared GPS (${loc.isStale ? 'Stale' : 'Live'})</strong><br>${loc.name}<br>Captured: ${formatTime(loc.capturedAt)}`
        )
        .addTo(layerGroups.gps);
    });

    cachedRequests = data.emergencyAssistanceLocations || [];
    cachedRequests.forEach((req) => {
      const [lng, lat] = req.coordinates;
      L.circleMarker([lat, lng], {
        radius: 9,
        color: '#ffffff',
        fillColor: '#b3261e',
        fillOpacity: 1,
        weight: 2
      })
        .bindPopup(
          `<strong>SOS (${req.priority.toUpperCase()})</strong><br>${req.name} (${req.mobile})<br>${req.description}`
        )
        .addTo(layerGroups.sos);
    });

    (data.resources || []).forEach((res) => {
      const [lng, lat] = res.location.coordinates;
      const color = res.operationalStatus === 'operational' ? '#0d3824' : '#9d5d02';
      L.circleMarker([lat, lng], {
        radius: 7,
        color: '#ffffff',
        fillColor: color,
        fillOpacity: 0.95,
        weight: 2
      })
        .bindPopup(
          `<strong>${res.resourceName}</strong><br>Type: ${res.resourceType}<br>Status: ${res.operationalStatus} (${res.currentOccupancy}/${res.capacity})`
        )
        .addTo(layerGroups.res);
    });

    (data.reports || []).forEach((rep) => {
      const [lng, lat] = rep.location.coordinates;
      L.circleMarker([lat, lng], {
        radius: 6,
        color: rep.verificationStatus === 'verified' ? '#15803d' : '#d97706',
        fillColor: '#ffffff',
        fillOpacity: 1,
        weight: 2.5
      })
        .bindPopup(`<strong>Report (${rep.verificationStatus})</strong><br>${rep.category}: ${rep.description}`)
        .addTo(layerGroups.rep);
    });

    renderRequestsTable();
  }

  function renderRequestsTable() {
    const tbody = document.getElementById('sos-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const filtered = cachedRequests.filter((r) => {
      if (currentStatusFilter === 'new') return r.requestStatus === 'received' || r.requestStatus === 'acknowledged';
      if (currentStatusFilter === 'dispatched') return r.requestStatus === 'assigned' || r.requestStatus === 'in_progress';
      if (currentStatusFilter === 'resolved') return r.requestStatus === 'resolved';
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#5c6b63;">No assistance requests in this filter.</td></tr>';
      return;
    }

    filtered.forEach((r) => {
      const tr = document.createElement('tr');
      const coordsText = r.coordinates ? `${r.coordinates[1].toFixed(4)}° N, ${r.coordinates[0].toFixed(4)}° E` : 'Belagavi';
      const statusCls = r.requestStatus === 'resolved' ? 'resolved' : r.requestStatus === 'assigned' || r.requestStatus === 'in_progress' ? 'dispatched' : 'new';

      tr.innerHTML = `
        <td><strong>${r.name}</strong><br><small>${r.mobile || ''}</small></td>
        <td>${coordsText}<br><small>${r.description}</small></td>
        <td><span class="urgency-pill urgency-${r.priority === 'critical' ? 'critical' : 'high'}">${(r.priority || 'high').toUpperCase()}</span></td>
        <td>${r.peopleAffected || 1}</td>
        <td><span class="status-badge ${statusCls}">${r.requestStatus}</span></td>
        <td>
          <div class="action-btn-group">
            <button type="button" class="table-btn primary" data-dispatch="${r.id}">Dispatch</button>
            <button type="button" class="table-btn secondary" data-resolve="${r.id}">Resolve</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderActivity(data) {
    const list = document.getElementById('activity-feed-list');
    if (!list) return;
    list.innerHTML = '';

    (data.activity || []).forEach((item) => {
      const div = document.createElement('div');
      div.className = 'activity-item ' + (item.type || '');
      div.innerHTML = `
        <div class="activity-item-top">
          <span>${item.title}</span>
          <span class="activity-item-time">${formatTime(item.timestamp)}</span>
        </div>
        <div class="activity-item-detail">${item.detail || ''}</div>
      `;
      list.appendChild(div);
    });

    if (data.sourceStatuses) renderSourceStatuses(data.sourceStatuses);
  }

  async function loadDashboardData() {
    const qs = `?district=${encodeURIComponent(currentDistrict)}${currentAreaId ? '&areaId=' + encodeURIComponent(currentAreaId) : ''}`;
    try {
      const [summary, mapData, activityData] = await Promise.all([
        window.FloodGuardAPI.request('/api/eoc/dashboard/summary' + qs),
        window.FloodGuardAPI.request('/api/eoc/dashboard/map' + qs),
        window.FloodGuardAPI.request('/api/eoc/dashboard/activity?district=' + encodeURIComponent(currentDistrict))
      ]);
      renderSummary(summary);
      renderMap(mapData);
      renderActivity(activityData);
    } catch (err) {
      // Offline / unauthenticated local fallback
      renderSummary(FALLBACK_DATA.summary);
      renderMap(FALLBACK_DATA.map);
      renderActivity(FALLBACK_DATA.activity);
    }
  }

  async function loadMonitoringAreas() {
    const select = document.getElementById('monitoring-area-select');
    if (!select) return;
    try {
      const { areas } = await window.FloodGuardAPI.request('/api/eoc/monitoring-areas?district=' + encodeURIComponent(currentDistrict));
      if (areas && areas.length > 0) {
        select.innerHTML = areas.map((a) => `<option value="${a._id}">${a.areaName}</option>`).join('');
        currentAreaId = areas[0]._id;
      } else {
        select.innerHTML = '<option value="">Entire District Boundary</option>';
        currentAreaId = '';
      }
    } catch (e) {
      currentAreaId = '';
    }
  }

  function initSocketIO() {
    if (typeof window.io !== 'function') return;
    const token = window.FloodGuardAPI.getToken();
    const socket = window.io({ auth: { token } });
    const pill = document.getElementById('socket-status-pill');

    socket.on('connect', () => {
      if (pill) pill.style.borderColor = '#22c55e';
      socket.emit('eoc:subscribe', { district: currentDistrict, areaId: currentAreaId });
    });

    // Reconnection recovery: pull latest persisted MongoDB state
    socket.io.on('reconnect', () => {
      socket.emit('eoc:subscribe', { district: currentDistrict, areaId: currentAreaId });
      loadDashboardData();
    });

    socket.on('dashboard:refresh', () => {
      loadDashboardData();
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setInterval(() => {
      const el = document.getElementById('telemetry-clock');
      if (el) el.textContent = 'LIVE • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST';
    }, 1000);

    initMap();
    await loadMonitoringAreas();
    await loadDashboardData();
    initSocketIO();

    document.getElementById('aoi-selector').addEventListener('change', async (e) => {
      currentDistrict = e.target.value;
      await loadMonitoringAreas();
      await loadDashboardData();
    });

    document.getElementById('monitoring-area-select').addEventListener('change', async (e) => {
      currentAreaId = e.target.value;
      await loadDashboardData();
    });

    document.getElementById('btn-refresh-dashboard').addEventListener('click', loadDashboardData);

    document.querySelectorAll('.sos-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.sos-tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentStatusFilter = btn.getAttribute('data-status');
        renderRequestsTable();
      });
    });

    // Dispatch & Resolve handlers
    document.getElementById('sos-table-body').addEventListener('click', async (e) => {
      const dispatchBtn = e.target.closest('[data-dispatch]');
      const resolveBtn = e.target.closest('[data-resolve]');

      if (dispatchBtn) {
        selectedTicketId = dispatchBtn.getAttribute('data-dispatch');
        document.getElementById('dispatch-modal').style.display = 'flex';
      } else if (resolveBtn) {
        const id = resolveBtn.getAttribute('data-resolve');
        try {
          await window.FloodGuardAPI.request(`/api/eoc/assistance/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ requestStatus: 'resolved' })
          });
        } catch (err) {}
        await loadDashboardData();
      }
    });

    document.getElementById('close-modal-btn').addEventListener('click', () => (document.getElementById('dispatch-modal').style.display = 'none'));
    document.getElementById('cancel-dispatch-btn').addEventListener('click', () => (document.getElementById('dispatch-modal').style.display = 'none'));
    document.getElementById('confirm-dispatch-btn').addEventListener('click', async () => {
      if (selectedTicketId) {
        try {
          await window.FloodGuardAPI.request(`/api/eoc/assistance/${selectedTicketId}`, {
            method: 'PATCH',
            body: JSON.stringify({ requestStatus: 'assigned' })
          });
        } catch (err) {}
      }
      document.getElementById('dispatch-modal').style.display = 'none';
      await loadDashboardData();
    });

    // Broadcast Alert Modal
    const bcModal = document.getElementById('broadcast-modal');
    document.getElementById('btn-broadcast-alert').addEventListener('click', () => (bcModal.style.display = 'flex'));
    document.getElementById('close-broadcast-btn').addEventListener('click', () => (bcModal.style.display = 'none'));
    document.getElementById('cancel-broadcast-btn').addEventListener('click', () => (bcModal.style.display = 'none'));
    document.getElementById('confirm-broadcast-btn').addEventListener('click', async () => {
      try {
        await window.FloodGuardAPI.request('/api/eoc/alerts', {
          method: 'POST',
          body: JSON.stringify({
            title: document.getElementById('bc-title').value,
            severity: document.getElementById('bc-severity').value,
            message: document.getElementById('bc-msg').value,
            alertType: 'flood_warning',
            targetDistricts: [currentDistrict],
            expiresAt: new Date(Date.now() + 86400 * 1000).toISOString()
          })
        });
      } catch (err) {}
      bcModal.style.display = 'none';
      await loadDashboardData();
    });
  });
})();
