// ========================================================
// FloodGuard - Page 4: Resources, Community Reports & Routing
// ========================================================

(function () {
  'use strict';

  let resMap = null;
  let resMarker = null;
  let roadsMap = null;
  let roadsLayer = null;
  let routeLayer = null;
  let currentReportFilter = 'pending';

  function fmt(dt) {
    if (!dt) return '—';
    const d = new Date(dt);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function switchTab(tabName) {
    document.querySelectorAll('.ops-tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabName));
    document.querySelectorAll('.ops-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabName));
    setTimeout(() => {
      if (tabName === 'resources' && resMap) resMap.invalidateSize();
      if (tabName === 'roads' && roadsMap) roadsMap.invalidateSize();
    }, 150);
  }

  function initMaps() {
    resMap = L.map('res-picker-map', { center: [15.856, 74.508], zoom: 13 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(resMap);
    resMarker = L.marker([15.856, 74.508], { draggable: true }).addTo(resMap);

    resMap.on('click', (e) => {
      resMarker.setLatLng(e.latlng);
      document.getElementById('res-coords').value = `${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}`;
    });

    roadsMap = L.map('roads-map', { center: [15.852, 74.498], zoom: 13 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(roadsMap);
    roadsLayer = L.layerGroup().addTo(roadsMap);
    routeLayer = L.layerGroup().addTo(roadsMap);
  }

  async function loadResources() {
    const list = document.getElementById('resources-list');
    const destSel = document.getElementById('rt-dest');
    let resources = [];
    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/resources');
      resources = res.resources || [];
    } catch (e) {
      resources = [
        {
          _id: 'demo-res-1',
          resourceName: 'Government Model High School Shelter',
          resourceType: 'shelter',
          operationalStatus: 'operational',
          verificationStatus: 'verified',
          capacity: 250,
          currentOccupancy: 110,
          contactNumber: '+91 831 240 7111',
          lastVerifiedAt: new Date(),
          location: { coordinates: [74.508, 15.856] }
        }
      ];
    }

    destSel.innerHTML = resources
      .filter((r) => r.operationalStatus === 'operational' && r.verificationStatus === 'verified')
      .map((r) => `<option value="${r._id}">${r.resourceName}</option>`)
      .join('');

    list.innerHTML = '';
    resources.forEach((r) => {
      const card = document.createElement('div');
      card.className = 'ops-item-card';
      card.innerHTML = `
        <div class="ops-item-top">
          <strong>${r.resourceName} (${r.resourceType})</strong>
          <span class="status-badge ${r.operationalStatus === 'operational' ? 'resolved' : 'new'}">${r.operationalStatus} • ${r.verificationStatus}</span>
        </div>
        <div>Occupancy: <strong>${r.currentOccupancy}/${r.capacity}</strong> • Contact: ${r.contactNumber}</div>
        <div>Last Verified: ${fmt(r.lastVerifiedAt)}</div>
        <div class="ops-actions-bar">
          <button type="button" class="table-btn primary" data-verify-res="${r._id}">Verify &amp; Publish</button>
          <button type="button" class="table-btn secondary" data-status-res="${r._id}" data-next-status="full">Mark Full</button>
          <button type="button" class="table-btn secondary" data-status-res="${r._id}" data-next-status="temporarily_closed">Mark Closed</button>
          <button type="button" class="table-btn secondary" data-status-res="${r._id}" data-next-status="operational">Reopen</button>
        </div>
      `;
      list.appendChild(card);
    });
  }

  async function loadReports() {
    const tbody = document.getElementById('reports-tbody');
    tbody.innerHTML = '';
    let reports = [];
    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/reports?status=' + encodeURIComponent(currentReportFilter));
      reports = res.reports || [];
    } catch (e) {
      reports = [];
    }

    if (reports.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#5c6b63;">No ${currentReportFilter} reports.</td></tr>`;
      return;
    }

    reports.forEach((rep) => {
      const [lng, lat] = rep.location.coordinates;
      const photoUrl = rep.photoUrls?.[0];
      const photoHtml = photoUrl
        ? `<div style="margin-top:6px;"><a href="${photoUrl}" target="_blank" rel="noopener"><img src="${photoUrl}" alt="Report photo" style="max-height:68px;max-width:120px;border-radius:6px;border:1px solid #d5dfd9;object-fit:cover;" onerror="this.outerHTML='<span style=&quot;display:inline-block;padding:4px 8px;border-radius:6px;background:#f4f6f5;color:#5c6b63;font-size:0.75rem;border:1px dashed #c8d3cd;&quot;>Image unavailable</span>'"></a></div>`
        : '<div style="margin-top:4px;font-size:0.75rem;color:#6c757d;">No photo attached</div>';
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${String(rep._id).slice(-6)}</code></td>
        <td>${rep.citizenId?.name || 'Citizen'}</td>
        <td>${rep.category}</td>
        <td>${rep.description}${photoHtml}</td>
        <td>${lat.toFixed(4)}°, ${lng.toFixed(4)}°</td>
        <td>${fmt(rep.submittedAt)}</td>
        <td><span class="status-badge ${rep.verificationStatus === 'verified' ? 'resolved' : 'new'}">${rep.verificationStatus}</span></td>
        <td>
          <div class="action-btn-group">
            <button type="button" class="table-btn primary" data-review-rep="${rep._id}" data-rep-status="verified">Approve</button>
            <button type="button" class="table-btn secondary" data-review-rep="${rep._id}" data-rep-status="rejected">Reject</button>
            <button type="button" class="table-btn secondary" data-review-rep="${rep._id}" data-rep-status="needs_more_information">More Info</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function loadRoads() {
    const list = document.getElementById('roads-list');
    roadsLayer.clearLayers();
    let roads = [];
    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/roads');
      roads = res.roads || [];
    } catch (e) {
      roads = [
        {
          _id: 'demo-road-1',
          roadName: 'NH-48 Service Road near Kali Embankment',
          condition: 'flooded',
          lastCheckedAt: new Date(),
          geometry: { coordinates: [[74.502, 15.852], [74.509, 15.861]] }
        }
      ];
    }

    list.innerHTML = '';
    roads.forEach((road) => {
      const latlngs = (road.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
      const color = road.condition === 'open' ? '#15803d' : road.condition === 'uncertain' ? '#d97706' : '#b3261e';
      if (latlngs.length >= 2) {
        L.polyline(latlngs, { color, weight: 5 })
          .bindPopup(`<strong>${road.roadName}</strong><br>Condition: ${road.condition}<br>Checked: ${fmt(road.lastCheckedAt)}`)
          .addTo(roadsLayer);
      }

      const card = document.createElement('div');
      card.className = 'ops-item-card';
      card.innerHTML = `
        <div class="ops-item-top">
          <strong>${road.roadName}</strong>
          <span class="status-badge ${road.condition === 'open' ? 'resolved' : 'new'}">${road.condition.toUpperCase()}</span>
        </div>
        <div>Last Checked: ${fmt(road.lastCheckedAt)}</div>
        <div class="ops-actions-bar">
          <button type="button" class="table-btn secondary" data-road-id="${road._id}" data-road-cond="open">Open</button>
          <button type="button" class="table-btn secondary" data-road-id="${road._id}" data-road-cond="flooded">Flooded</button>
          <button type="button" class="table-btn secondary" data-road-id="${road._id}" data-road-cond="closed">Closed</button>
          <button type="button" class="table-btn secondary" data-road-id="${road._id}" data-road-cond="uncertain">Uncertain</button>
        </div>
      `;
      list.appendChild(card);
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setInterval(() => {
      const el = document.getElementById('telemetry-clock');
      if (el) el.textContent = 'LIVE • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST';
    }, 1000);

    document.querySelectorAll('.ops-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    initMaps();
    await Promise.all([loadResources(), loadReports(), loadRoads()]);

    document.getElementById('resource-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const [lat, lng] = document.getElementById('res-coords').value.split(',').map((s) => Number(s.trim()));
      const payload = {
        resourceName: document.getElementById('res-name').value.trim(),
        resourceType: document.getElementById('res-type').value,
        operationalStatus: document.getElementById('res-status').value,
        capacity: Number(document.getElementById('res-cap').value),
        currentOccupancy: Number(document.getElementById('res-occ').value),
        contactNumber: document.getElementById('res-contact').value.trim(),
        accessibility: document.getElementById('res-access').value.split(',').map((s) => s.trim()).filter(Boolean),
        district: 'Belagavi',
        location: { type: 'Point', coordinates: [lng, lat] }
      };
      try {
        await window.FloodGuardAPI.request('/api/eoc/resources', { method: 'POST', body: JSON.stringify(payload) });
        e.target.reset();
        await loadResources();
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById('resources-list').addEventListener('click', async (e) => {
      const vBtn = e.target.closest('[data-verify-res]');
      const sBtn = e.target.closest('[data-status-res]');
      try {
        if (vBtn) {
          await window.FloodGuardAPI.request(`/api/eoc/resources/${vBtn.getAttribute('data-verify-res')}/verify`, { method: 'PATCH' });
          await loadResources();
        } else if (sBtn) {
          await window.FloodGuardAPI.request(`/api/eoc/resources/${sBtn.getAttribute('data-status-res')}`, {
            method: 'PUT',
            body: JSON.stringify({ operationalStatus: sBtn.getAttribute('data-next-status') })
          });
          await loadResources();
        }
      } catch (err) {
        alert(err.message);
      }
    });

    document.querySelectorAll('[data-rfilter]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        document.querySelectorAll('[data-rfilter]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        currentReportFilter = btn.getAttribute('data-rfilter');
        await loadReports();
      });
    });

    document.getElementById('reports-tbody').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-review-rep]');
      if (!btn) return;
      const id = btn.getAttribute('data-review-rep');
      const verificationStatus = btn.getAttribute('data-rep-status');
      const verificationNotes = prompt('Verification note / reason (optional):', '') || '';
      try {
        await window.FloodGuardAPI.request(`/api/eoc/reports/${id}/review`, {
          method: 'PATCH',
          body: JSON.stringify({ verificationStatus, verificationNotes })
        });
        await loadReports();
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById('roads-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-road-id]');
      if (!btn) return;
      try {
        await window.FloodGuardAPI.request(`/api/eoc/roads/${btn.getAttribute('data-road-id')}`, {
          method: 'PATCH',
          body: JSON.stringify({ condition: btn.getAttribute('data-road-cond') })
        });
        await loadRoads();
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById('dijkstra-test-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const box = document.getElementById('rt-result');
      const dest = document.getElementById('rt-dest').value;
      const mode = document.getElementById('rt-mode').value;
      routeLayer.clearLayers();
      try {
        const res = await window.FloodGuardAPI.request('/api/routes/calculate', {
          method: 'POST',
          body: JSON.stringify({ district: 'Belagavi', lat: 15.8497, lng: 74.4977, dest, mode })
        });
        box.style.display = 'block';
        if (!res.isFeasible) {
          box.innerHTML = `<strong>No usable route:</strong> ${res.message || res.reason}<br><small>Road data last checked at: ${fmt(res.lastCheckedAt)}</small>`;
        } else {
          L.polyline(res.pathCoordinates, { color: '#15803d', weight: 6 }).addTo(routeLayer);
          box.innerHTML = `<strong>${res.totalDistanceKm} km (~${res.estimatedMinutes} mins)</strong><br>${res.disclaimer}<br><small>Blocked edges excluded: ${res.blockedEdgesExcluded} • Checked: ${fmt(res.lastCheckedAt)}</small>`;
        }
      } catch (err) {
        box.style.display = 'block';
        box.textContent = err.message;
      }
    });

    if (typeof window.io === 'function') {
      const socket = window.io({ auth: { token: window.FloodGuardAPI.getToken() } });
      socket.on('dashboard:refresh', () => {
        loadResources();
        loadReports();
        loadRoads();
      });
    }
  });
})();
