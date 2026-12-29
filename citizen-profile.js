(function () {
  let map, homeMarker;
  let selectedLatLng = [15.8497, 74.4977];

  function initHomeMap() {
    map = L.map('home-picker-map').setView(selectedLatLng, 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    homeMarker = L.marker(selectedLatLng, { draggable: true }).addTo(map);
    homeMarker.on('dragend', (e) => {
      const p = e.target.getLatLng();
      setSelectedCoords(p.lat, p.lng);
    });
    map.on('click', (e) => setSelectedCoords(e.latlng.lat, e.latlng.lng));
  }

  function setSelectedCoords(lat, lng) {
    selectedLatLng = [Number(lat), Number(lng)];
    if (homeMarker) homeMarker.setLatLng(selectedLatLng);
    const box = document.getElementById('loc-coords-text');
    if (box) box.value = `${selectedLatLng[0].toFixed(5)}, ${selectedLatLng[1].toFixed(5)}`;
  }

  async function loadProfileAndLocations() {
    const token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
    if (!token) {
      document.getElementById('cp-profile-msg').textContent = 'Sign in via Citizen Login to load and save your profile.';
      return;
    }
    try {
      const data = await window.FloodGuardAPI.request('/api/citizen/profile');
      if (data.user) {
        document.getElementById('cp-name').value = data.user.name || '';
        document.getElementById('cp-email').value = data.user.email || '';
        document.getElementById('cp-mobile').value = data.user.mobile || '';
      }
      if (data.profile) {
        document.getElementById('cp-district').value = data.profile.district || 'Belagavi';
        document.getElementById('cp-state').value = data.profile.state || 'Karnataka';
        document.getElementById('cp-lang').value = data.profile.preferredLanguage || 'en';
        if (data.profile.emergencyContact) {
          document.getElementById('cp-ec-name').value = data.profile.emergencyContact.name || '';
          document.getElementById('cp-ec-rel').value = data.profile.emergencyContact.relationship || '';
          document.getElementById('cp-ec-phone').value = data.profile.emergencyContact.phone || '';
        }
      }
      if (data.homeLocation && data.homeLocation.location?.coordinates) {
        const [lng, lat] = data.homeLocation.location.coordinates;
        setSelectedCoords(lat, lng);
        if (map) map.setView([lat, lng], 13);
        document.getElementById('loc-address-label').value = data.homeLocation.addressLabel || '';
      }
      const gpsState = document.getElementById('gps-share-state');
      if (data.sharedLocation && data.sharedLocation.isActive) {
        gpsState.textContent = `Active • Last shared at ${new Date(data.sharedLocation.capturedAt).toLocaleString()}`;
      } else {
        gpsState.textContent = 'Disabled (Registered home location remains saved)';
      }
    } catch (err) {
      document.getElementById('cp-profile-msg').textContent = err.message;
    }
  }

  async function loadNotifications() {
    const listEl = document.getElementById('cp-notif-list');
    const token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
    try {
      const [notifRes, alertRes] = await Promise.all([
        token ? window.FloodGuardAPI.request('/api/citizen/notifications').catch(() => ({ notifications: [] })) : Promise.resolve({ notifications: [] }),
        window.FloodGuardAPI.request('/api/citizen/alerts?district=Belagavi').catch(() => ({ alerts: [] }))
      ]);

      const items = [];
      (notifRes.notifications || []).forEach((n) => items.push({
        id: n._id, title: n.title, message: n.message, kind: 'eoc',
        isRead: n.isRead, time: n.deliveredAt, canMark: true
      }));
      (alertRes.alerts || []).forEach((a) => items.push({
        id: a._id, title: a.title, message: a.message,
        kind: a.alertType === 'flood_warning' ? 'official' : 'eoc',
        isRead: true, time: a.publishedAt, expiresAt: a.expiresAt, canMark: false
      }));

      if (!items.length) {
        listEl.innerHTML = '<p style="font-size:0.86rem;color:var(--muted);">No alerts or notifications at this time.</p>';
        return;
      }

      listEl.innerHTML = '';
      items.forEach((it) => {
        const div = document.createElement('div');
        div.className = `notif-item ${it.isRead ? '' : 'unread'}`;
        div.innerHTML = `
          <div>
            <span class="${it.kind === 'official' ? 'badge-official' : 'badge-eoc'}">${it.kind === 'official' ? 'Official Warning' : 'EOC Update'}</span>
            <h4 style="margin:0.35rem 0 0.2rem;font-size:0.95rem;">${it.title}</h4>
            <p style="font-size:0.84rem;color:var(--ink);">${it.message}</p>
            <small style="color:var(--muted);">Published: ${it.time ? new Date(it.time).toLocaleString() : 'Recent'}${it.expiresAt ? ' • Expires: ' + new Date(it.expiresAt).toLocaleString() : ''}</small>
          </div>
          ${it.canMark && !it.isRead ? `<button type="button" class="btn-primary" style="padding:0.35rem 0.7rem;font-size:0.78rem;" data-mark-read="${it.id}">Mark Read</button>` : ''}
        `;
        listEl.appendChild(div);
      });

      listEl.querySelectorAll('[data-mark-read]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-mark-read');
          await window.FloodGuardAPI.request(`/api/citizen/notifications/${id}/read`, { method: 'PATCH' });
          loadNotifications();
        });
      });
    } catch (err) {
      listEl.textContent = err.message;
    }
  }

  async function loadPreparedness() {
    const colEl = document.getElementById('prep-columns');
    try {
      const data = await window.FloodGuardAPI.request('/api/citizen/preparedness?district=Belagavi');
      localStorage.setItem('floodguard_prep_cache', JSON.stringify(data.phases));
      renderPrep(data.phases);
    } catch (_) {
      const cached = localStorage.getItem('floodguard_prep_cache');
      if (cached) renderPrep(JSON.parse(cached));
      else colEl.textContent = 'Preparedness guidance unavailable offline until loaded once.';
    }
  }

  function renderPrep(phases) {
    const colEl = document.getElementById('prep-columns');
    const labels = [
      ['before', 'Before Flood'],
      ['during', 'During Flood'],
      ['after', 'After Flood']
    ];
    colEl.innerHTML = labels.map(([k, title]) => `
      <div class="prep-col">
        <h3>${title}</h3>
        <ul>${(phases[k] || []).map((t) => `<li>${t}</li>`).join('')}</ul>
      </div>
    `).join('');
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHomeMap();
    loadProfileAndLocations();
    loadNotifications();
    loadPreparedness();

    document.querySelectorAll('.subtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-tab');
        document.querySelectorAll('.subtab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.ptab-panel').forEach((p) => { p.style.display = p.id === id ? 'block' : 'none'; });
        if (id === 'ptab-location') setTimeout(() => map && map.invalidateSize(), 120);
      });
    });

    document.getElementById('cp-profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const msg = document.getElementById('cp-profile-msg');
      try {
        await window.FloodGuardAPI.request('/api/citizen/profile', {
          method: 'PUT',
          body: {
            district: document.getElementById('cp-district').value,
            state: document.getElementById('cp-state').value,
            preferredLanguage: document.getElementById('cp-lang').value,
            emergencyContact: {
              name: document.getElementById('cp-ec-name').value,
              relationship: document.getElementById('cp-ec-rel').value,
              phone: document.getElementById('cp-ec-phone').value
            }
          }
        });
        msg.textContent = 'Profile saved to MongoDB and synchronized with EOC.';
      } catch (err) {
        msg.textContent = err.message;
      }
    });

    document.getElementById('save-home-loc-btn').addEventListener('click', async () => {
      const msg = document.getElementById('loc-msg');
      try {
        await window.FloodGuardAPI.request('/api/citizen/locations', {
          method: 'PUT',
          body: {
            latitude: selectedLatLng[0],
            longitude: selectedLatLng[1],
            district: document.getElementById('cp-district').value || 'Belagavi',
            addressLabel: document.getElementById('loc-address-label').value
          }
        });
        msg.textContent = 'Registered home location saved to MongoDB.';
      } catch (err) {
        msg.textContent = err.message;
      }
    });

    document.getElementById('enable-gps-btn').addEventListener('click', () => {
      const msg = document.getElementById('loc-msg');
      const gpsState = document.getElementById('gps-share-state');
      const sendCoords = async (lat, lng) => {
        await window.FloodGuardAPI.request('/api/citizen/location/share', {
          method: 'POST',
          body: { latitude: lat, longitude: lng, district: document.getElementById('cp-district').value || 'Belagavi', consentGranted: true }
        });
        gpsState.textContent = `Active • Last shared at ${new Date().toLocaleString()}`;
        msg.textContent = 'Live GPS position shared with EOC.';
      };
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => sendCoords(pos.coords.latitude, pos.coords.longitude),
          () => sendCoords(selectedLatLng[0], selectedLatLng[1])
        );
      }
    });

    document.getElementById('stop-gps-btn').addEventListener('click', async () => {
      const msg = document.getElementById('loc-msg');
      try {
        await window.FloodGuardAPI.request('/api/citizen/share-location', { method: 'DELETE' });
        document.getElementById('gps-share-state').textContent = 'Disabled (Registered home location remains saved)';
        msg.textContent = 'Live GPS sharing stopped.';
      } catch (err) {
        msg.textContent = err.message;
      }
    });

    document.getElementById('cp-delete-account').addEventListener('click', async () => {
      if (!confirm('Permanently delete your FloodGuard account and location records?')) return;
      try {
        await window.FloodGuardAPI.request('/api/auth/citizen/account', { method: 'DELETE' });
        window.FloodGuardAPI.clearAuth();
        window.location.href = 'index.html';
      } catch (err) {
        document.getElementById('cp-profile-msg').textContent = err.message;
      }
    });

    document.getElementById('prof-logout-btn').addEventListener('click', () => {
      if (window.FloodGuardAPI) window.FloodGuardAPI.clearAuth();
    });

    if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
      window.FloodGuardAPI.connectSocket({
        'notification:new': loadNotifications,
        'alert:published': loadNotifications
      });
    }
  });
})();
