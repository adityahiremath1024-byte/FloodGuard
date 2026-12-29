// ========================================================
// FloodGuard - Page 3: Citizen Registry & Exposure Monitoring
// ========================================================

(function () {
  'use strict';

  let locMap = null;
  let locMarkers = null;
  let currentAreaId = '';
  let currentFloodObsId = '';

  function fmt(dt) {
    if (!dt) return '—';
    const d = new Date(dt);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function switchTab(tabName) {
    document.querySelectorAll('.ops-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('.cit-panel').forEach((p) => {
      p.classList.toggle('active', p.id === 'tab-' + tabName);
    });
    if (tabName === 'locations' && locMap) {
      setTimeout(() => locMap.invalidateSize(), 150);
    }
  }

  async function loadAreas() {
    const sel = document.getElementById('cit-area-select');
    const district = document.getElementById('cit-district-filter').value || 'Belagavi';
    try {
      const { areas } = await window.FloodGuardAPI.request('/api/eoc/monitoring-areas?district=' + encodeURIComponent(district));
      if (areas && areas.length > 0) {
        sel.innerHTML = areas.map((a) => `<option value="${a._id}">${a.areaName}</option>`).join('');
        currentAreaId = areas[0]._id;
      }
    } catch (e) {
      currentAreaId = '';
    }
  }

  async function loadRegistry() {
    const q = document.getElementById('cit-search-input').value.trim();
    const district = document.getElementById('cit-district-filter').value;
    const tbody = document.getElementById('registry-tbody');
    tbody.innerHTML = '';

    let citizens = [];
    try {
      const res = await window.FloodGuardAPI.request(
        `/api/eoc/citizens/search?q=${encodeURIComponent(q)}&district=${encodeURIComponent(district)}`
      );
      citizens = res.citizens || [];
    } catch (e) {
      citizens = [
        {
          citizenId: 'demo-cit-1',
          name: 'Aditya Patil',
          mobile: '+91 98450 12345',
          district: 'Belagavi',
          createdAt: new Date(),
          status: 'Active',
          registeredLocation: { addressLabel: 'Tilakwadi, Belagavi', location: { coordinates: [74.4977, 15.8497] } }
        }
      ];
    }

    if (citizens.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#5c6b63;">No citizens match this filter.</td></tr>';
      return;
    }

    citizens.forEach((c) => {
      const coords = c.registeredLocation?.location?.coordinates;
      const locStr = c.registeredLocation?.addressLabel || (coords ? `${coords[1].toFixed(4)}° N, ${coords[0].toFixed(4)}° E` : 'Not set');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><code>${String(c.citizenId).slice(-6)}</code></td>
        <td><strong>${c.name}</strong></td>
        <td>${c.mobile}</td>
        <td>${c.district}</td>
        <td>${locStr}</td>
        <td>${fmt(c.createdAt)}</td>
        <td><span class="status-badge resolved">${c.status}</span></td>
        <td><button type="button" class="table-btn primary" data-open-citizen="${c.citizenId}">View Profile</button></td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function loadLocationsMap() {
    if (!locMap) {
      locMap = L.map('cit-loc-map', { center: [15.8497, 74.4977], zoom: 13 });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(locMap);
      locMarkers = L.layerGroup().addTo(locMap);
    }
    locMarkers.clearLayers();

    let data = null;
    try {
      if (currentAreaId) {
        data = await window.FloodGuardAPI.request('/api/eoc/citizens/locations/' + currentAreaId);
      } else {
        data = await window.FloodGuardAPI.request('/api/eoc/dashboard/map?district=' + encodeURIComponent(document.getElementById('cit-district-filter').value || 'Belagavi'));
      }
    } catch (e) {
      data = {
        registeredHomes: [{ citizenId: { name: 'Aditya Patil' }, addressLabel: 'Tilakwadi Home', location: { coordinates: [74.4977, 15.8497] } }],
        sharedGps: [{ citizenId: { name: 'Aditya Patil' }, capturedAt: new Date(), location: { coordinates: [74.495, 15.848] } }],
        emergencyRequests: [{ citizenId: { name: 'Aditya Patil' }, description: 'Water ~3.2 ft', location: { coordinates: [74.4952, 15.8482] } }]
      };
    }

    (data.registeredHomes || data.registeredCitizenLocations || []).forEach((h) => {
      const coords = h.location?.coordinates || h.coordinates;
      if (!coords) return;
      L.circleMarker([coords[1], coords[0]], { radius: 7, color: '#1d4ed8', fillColor: '#60a5fa', fillOpacity: 0.9, weight: 2 })
        .bindPopup(`<strong>Registered Home</strong><br>${h.citizenId?.name || h.name}<br>${h.addressLabel || ''}`)
        .addTo(locMarkers);
    });

    (data.sharedGps || data.currentSharedLocations || []).forEach((g) => {
      const coords = g.location?.coordinates || g.coordinates;
      if (!coords) return;
      L.circleMarker([coords[1], coords[0]], { radius: 7, color: '#15803d', fillColor: '#22c55e', fillOpacity: 0.95, weight: 2 })
        .bindPopup(`<strong>Shared GPS</strong><br>${g.citizenId?.name || g.name}<br>Captured: ${fmt(g.capturedAt)}`)
        .addTo(locMarkers);
    });

    (data.emergencyRequests || data.emergencyAssistanceLocations || []).forEach((r) => {
      const coords = r.location?.coordinates || r.coordinates;
      if (!coords) return;
      L.circleMarker([coords[1], coords[0]], { radius: 9, color: '#ffffff', fillColor: '#b3261e', fillOpacity: 1, weight: 2 })
        .bindPopup(`<strong>Emergency Assistance Location</strong><br>${r.citizenId?.name || r.name}<br>${r.description}`)
        .addTo(locMarkers);
    });
  }

  async function loadExposure() {
    const tbody = document.getElementById('exposure-tbody');
    tbody.innerHTML = '';

    let data = null;
    try {
      if (currentAreaId) {
        data = await window.FloodGuardAPI.request('/api/eoc/citizens/exposure/' + currentAreaId);
      }
    } catch (e) {}

    if (!data) {
      data = {
        counts: { totalRegisteredInArea: 1, potentiallyExposedLocations: 1, currentSharedGpsInArea: 1, activeAssistanceRequests: 1, citizensContacted: 1, situationUnconfirmed: 0 },
        exposedCitizens: [{ citizenId: 'demo-cit-1', name: 'Aditya Patil', mobile: '+91 98450 12345', addressLabel: 'Plot 42, Tilakwadi', coordinates: [74.4977, 15.8497], contacted: true, confirmedSafe: false }]
      };
    }

    currentFloodObsId = data.floodObservationId || '';
    const c = data.counts || {};
    document.getElementById('exp-total').textContent = c.totalRegisteredInArea ?? 0;
    document.getElementById('exp-overlap').textContent = c.potentiallyExposedLocations ?? 0;
    document.getElementById('exp-gps').textContent = c.currentSharedGpsInArea ?? 0;
    document.getElementById('exp-req').textContent = c.activeAssistanceRequests ?? 0;
    document.getElementById('exp-contacted').textContent = c.citizensContacted ?? 0;
    document.getElementById('exp-unconfirmed').textContent = c.situationUnconfirmed ?? 0;

    (data.exposedCitizens || []).forEach((ec) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${ec.name}</strong></td>
        <td>${ec.mobile}</td>
        <td>${ec.addressLabel || ''} (${ec.coordinates[1].toFixed(4)}°, ${ec.coordinates[0].toFixed(4)}°)</td>
        <td>${ec.contacted ? 'Yes' : 'No'}</td>
        <td><span class="status-badge ${ec.confirmedSafe ? 'resolved' : 'new'}">${ec.confirmedSafe ? 'Confirmed Safe' : 'Unconfirmed'}</span></td>
        <td><button type="button" class="table-btn primary" data-open-citizen="${ec.citizenId}">Contact</button></td>
      `;
      tbody.appendChild(tr);
    });
  }

  async function openCitizenContact(citizenId) {
    switchTab('contact');
    document.getElementById('cl-citizen-id').value = citizenId;
    const box = document.getElementById('contact-profile-box');
    const hist = document.getElementById('contact-history-list');
    const bar = document.getElementById('comm-actions-bar');

    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/citizens/' + citizenId);
      const u = res.user;
      const p = res.profile;
      const locs = res.locations || [];
      const home = locs.find((l) => l.locationType === 'registered_home');
      const shared = locs.find((l) => l.locationType === 'current_shared');

      box.innerHTML = `
        <div><strong>Name:</strong> ${u.name}</div>
        <div><strong>Mobile:</strong> ${u.mobile} | <strong>Email:</strong> ${u.email}</div>
        <div><strong>District:</strong> ${p?.district || 'Belagavi'} | <strong>Language:</strong> ${p?.preferredLanguage || 'English'}</div>
        <div><strong>Emergency Contact:</strong> ${p?.emergencyContact?.name || '—'} (${p?.emergencyContact?.phone || '—'})</div>
        <div><strong>Registered Home:</strong> ${home ? `${home.addressLabel} (${home.location.coordinates[1].toFixed(4)}°, ${home.location.coordinates[0].toFixed(4)}°)` : 'None'}</div>
        <div><strong>Shared GPS:</strong> ${shared ? `${shared.location.coordinates[1].toFixed(4)}°, ${shared.location.coordinates[0].toFixed(4)}° (${fmt(shared.capturedAt)})` : 'Not sharing'}</div>
      `;

      document.getElementById('call-citizen-link').href = 'tel:' + u.mobile.replace(/\s+/g, '');
      document.getElementById('sms-citizen-link').href = 'sms:' + u.mobile.replace(/\s+/g, '');
      document.getElementById('email-citizen-link').href = 'mailto:' + u.email;
      bar.style.display = 'flex';

      hist.innerHTML = (res.contactLogs || [])
        .map(
          (l) => `
          <div class="cl-item">
            <strong>${l.contactMethod.toUpperCase()} • ${l.situationStatus} (${fmt(l.attemptedAt)})</strong>
            <span>${l.contactOutcome}</span>
          </div>`
        )
        .join('') || '<p style="font-size:0.8rem;color:#5c6b63;">No contact attempts logged yet.</p>';
    } catch (e) {
      box.innerHTML = '<div><strong>Aditya Patil</strong><br>Mobile: +91 98450 12345 • District: Belagavi</div>';
      bar.style.display = 'flex';
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setInterval(() => {
      const el = document.getElementById('telemetry-clock');
      if (el) el.textContent = 'LIVE • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST';
    }, 1000);

    document.querySelectorAll('.ops-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    await loadAreas();
    await Promise.all([loadRegistry(), loadLocationsMap(), loadExposure()]);

    document.getElementById('btn-cit-search').addEventListener('click', loadRegistry);
    document.getElementById('cit-district-filter').addEventListener('change', async () => {
      await loadAreas();
      await Promise.all([loadRegistry(), loadLocationsMap(), loadExposure()]);
    });
    document.getElementById('cit-area-select').addEventListener('change', async (e) => {
      currentAreaId = e.target.value;
      await Promise.all([loadLocationsMap(), loadExposure()]);
    });

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-citizen]');
      if (btn) openCitizenContact(btn.getAttribute('data-open-citizen'));
    });

    document.getElementById('contact-log-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const citizenId = document.getElementById('cl-citizen-id').value;
      if (!citizenId) return alert('Select a citizen first.');
      try {
        await window.FloodGuardAPI.request('/api/eoc/contact-logs', {
          method: 'POST',
          body: JSON.stringify({
            citizenId,
            monitoringAreaId: currentAreaId || undefined,
            floodObservationId: currentFloodObsId || undefined,
            contactMethod: document.getElementById('cl-method').value,
            situationStatus: document.getElementById('cl-situation').value,
            contactOutcome: document.getElementById('cl-outcome').value,
            notes: document.getElementById('cl-notes').value
          })
        });
        document.getElementById('cl-outcome').value = '';
        document.getElementById('cl-notes').value = '';
        await openCitizenContact(citizenId);
        await loadExposure();
      } catch (err) {
        alert(err.message);
      }
    });

    if (typeof window.io === 'function') {
      const socket = window.io({ auth: { token: window.FloodGuardAPI.getToken() } });
      socket.on('dashboard:refresh', () => {
        loadRegistry();
        loadLocationsMap();
        loadExposure();
      });
    }
  });
})();
