// ========================================================
// FloodGuard - Map A: Flood Information Map Controller
// Blueprint Reference: Section 2.5.1
// ========================================================

(function () {
  'use strict';

  var DISTRICTS = {
    belagavi: {
      name: "Belagavi",
      center: [15.8497, 74.4977],
      zoom: 13,
      home: [15.8497, 74.4977],
      floodPolygons: [
        [
          [15.828, 74.475],
          [15.840, 74.488],
          [15.835, 74.495],
          [15.820, 74.480]
        ],
        [
          [15.860, 74.515],
          [15.870, 74.525],
          [15.865, 74.530],
          [15.855, 74.520]
        ]
      ],
      rainfall: {
        amount: "74.2 mm",
        station: "IMD Belagavi City",
        radarStatus: "Active Precipitation Band"
      },
      closures: [
        {
          id: "c1",
          road: "NH-48 Service Road near Kali Embankment",
          status: "Confirmed Submerged (Water Depth: 2.1 ft)",
          agency: "Belagavi Traffic Police & EOC",
          timestamp: "Today 10:15 IST",
          alternative: "Use Main Flyover Elevated Lane",
          coords: [15.8610, 74.5090]
        },
        {
          id: "c2",
          road: "Old Khanapur Bridge Crossing",
          status: "River Overflow – Impassable for all vehicles",
          agency: "District Disaster Management Authority",
          timestamp: "Today 08:45 IST",
          alternative: "Reroute via New Bypass Ring Road",
          coords: [15.8340, 74.4810]
        }
      ],
      reports: [
        {
          id: "rep1",
          category: "Road Submerged",
          desc: "Water level rising rapidly under Railway Bridge on 3rd Cross. Small cars unable to pass.",
          location: "Tilakwadi 3rd Cross",
          status: "Verified by EOC",
          timestamp: "35 mins ago",
          coords: [15.8450, 74.4990]
        },
        {
          id: "rep2",
          category: "Severe Waterlogging",
          desc: "Basement parking completely flooded near Shahapur Market. Power disconnected safely.",
          location: "Shahapur Main Bazaar",
          status: "Pending Ground Check",
          timestamp: "12 mins ago",
          coords: [15.8390, 74.5120]
        },
        {
          id: "rep3",
          category: "Road Obstruction",
          desc: "Large branch fallen across northbound lane near Circuit House.",
          location: "Circuit House Road",
          status: "Verified by EOC",
          timestamp: "1 hour ago",
          coords: [15.8660, 74.5030]
        }
      ]
    },
    cachar: {
      name: "Cachar",
      center: [24.8333, 92.7789],
      zoom: 12,
      home: [24.8333, 92.7789],
      floodPolygons: [
        [
          [24.825, 92.760],
          [24.845, 92.785],
          [24.838, 92.800],
          [24.818, 92.770]
        ]
      ],
      rainfall: { amount: "112.5 mm", station: "IMD Silchar", radarStatus: "Heavy Cloudburst" },
      closures: [
        {
          id: "c3",
          road: "Silchar-Kalain Road near Barak River",
          status: "Embankment breach, road completely cut off",
          agency: "Assam SDRF & PWD",
          timestamp: "Today 07:15 IST",
          alternative: "Use National Highway 37 Elevated Section",
          coords: [24.8420, 92.7910]
        }
      ],
      reports: [
        {
          id: "rep4",
          category: "River Overflow",
          desc: "Barak river breached secondary dike. Lowlands inundated.",
          location: "Tarapur West Ghat",
          status: "Verified by EOC",
          timestamp: "20 mins ago",
          coords: [24.8350, 92.7750]
        }
      ]
    },
    patna: {
      name: "Patna",
      center: [25.5941, 85.1376],
      zoom: 12,
      home: [25.5941, 85.1376],
      floodPolygons: [],
      rainfall: { amount: "42.0 mm", station: "IMD Patna Airport", radarStatus: "Moderate Showers" },
      closures: [],
      reports: []
    },
    ernakulam: {
      name: "Ernakulam",
      center: [9.9816, 76.2999],
      zoom: 12,
      home: [9.9816, 76.2999],
      floodPolygons: [],
      rainfall: { amount: "88.0 mm", station: "IMD Kochi Station", radarStatus: "Continuous Rainfall" },
      closures: [
        {
          id: "c4",
          road: "Aluva Manappuram River Walk",
          status: "Completely submerged due to Periyar swell",
          agency: "Kerala Police",
          timestamp: "Today 09:00 IST",
          alternative: "Use NH 544 Flyover",
          coords: [10.1050, 76.3550]
        }
      ],
      reports: []
    },
    pune: {
      name: "Pune",
      center: [18.5204, 73.8567],
      zoom: 12,
      home: [18.5204, 73.8567],
      floodPolygons: [],
      rainfall: { amount: "55.4 mm", station: "IMD Shivajinagar", radarStatus: "Intermittent Rain" },
      closures: [],
      reports: []
    }
  };

  var currentDist = 'belagavi';
  var activeFilter = 'all'; // 'all', 'verified', 'pending'
  var map = null;

  var layerGroups = {
    flood: L.layerGroup(),
    rainfall: L.layerGroup(),
    closures: L.layerGroup(),
    reports: L.layerGroup(),
    home: L.layerGroup()
  };

  var distSelect = document.getElementById('map-a-district-select');
  var closuresList = document.getElementById('map-a-closures-list');
  var reportsList = document.getElementById('map-a-reports-list');
  var toastEl = document.getElementById('toast-el');
  var toastText = document.getElementById('toast-msg-text');

  // Layer checkboxes
  var toggleFlood = document.getElementById('toggle-flood-layer');
  var toggleRain = document.getElementById('toggle-rainfall-layer');
  var toggleClosures = document.getElementById('toggle-closures-layer');
  var toggleReports = document.getElementById('toggle-reports-layer');

  function showToast(msg) {
    if (!toastEl) return;
    toastText.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(function () { toastEl.classList.remove('show'); }, 3000);
  }

  function initMap() {
    var data = DISTRICTS[currentDist];
    if (map) {
      map.remove();
    }

    map = L.map('map-a-canvas').setView(data.center, data.zoom);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    // Add all layer groups to map
    Object.keys(layerGroups).forEach(function (k) {
      layerGroups[k].addTo(map);
    });

    syncMapAFromBackend();
    renderLayers();
  }

  function syncMapAFromBackend() {
    if (!window.FloodGuardAPI) return;
    var distName = currentDist.charAt(0).toUpperCase() + currentDist.slice(1);
    window.FloodGuardAPI.request('/api/citizen/dashboard?district=' + encodeURIComponent(distName))
      .then(function (resp) {
        if (!resp) return;
        if (Array.isArray(resp.reports) && resp.reports.length && DISTRICTS[currentDist]) {
          DISTRICTS[currentDist].reports = resp.reports.map(function (r) {
            var c = r.location && r.location.coordinates ? r.location.coordinates : [74.4977, 15.8497];
            return {
              category: r.category,
              desc: r.description,
              status: r.verificationStatus === 'verified' ? 'Verified' : 'Pending',
              time: r.submittedAt ? new Date(r.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent',
              coords: [c[1], c[0]]
            };
          });
          renderLayers();
        }
      })
      .catch(function () {});
  }

  function renderLayers() {
    var data = DISTRICTS[currentDist];

    // Clear existing contents in layer groups
    Object.keys(layerGroups).forEach(function (k) {
      layerGroups[k].clearLayers();
    });

    // 1. Home Residence Marker
    var homeIcon = L.divIcon({
      className: 'home-icon-div',
      html: '<div style="background:#2563eb; width:20px; height:20px; border-radius:50%; border:3px solid #fff; box-shadow:0 0 10px #2563eb;"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    L.marker(data.home, { icon: homeIcon })
      .addTo(layerGroups.home)
      .bindPopup('<b>Your Saved Residence</b><br>Safe High Ground Area');

    // 2. Potential Flood Extent Layer (Sentinel-1 SAR via GEE)
    if (data.floodPolygons && data.floodPolygons.length > 0) {
      data.floodPolygons.forEach(function (polyCoords) {
        L.polygon(polyCoords, {
          color: '#dc2626',
          fillColor: '#ef4444',
          fillOpacity: 0.38,
          weight: 2,
          dashArray: '5, 5'
        }).addTo(layerGroups.flood)
          .bindPopup(`
            <div style="font-size:0.85rem; line-height:1.4;">
              <b style="color:#b91c1c;">Potential Flood Inundation Zone</b><br>
              <span>Source: <b>Sentinel-1 SAR / Google Earth Engine</b></span><br>
              <span>Observed: Today 06:14 UTC • Processed: 07:05 UTC</span><br>
              <span style="color:#c2410c; font-weight:600;">Status: Ground Validation Active</span>
            </div>
          `);
      });
    }

    // 3. Rainfall & Weather Warning Layer
    var rainCircle = L.circle(data.center, {
      color: '#0284c7',
      fillColor: '#38bdf8',
      fillOpacity: 0.12,
      radius: 4000,
      weight: 1.5
    }).addTo(layerGroups.rainfall);
    rainCircle.bindPopup(`
      <div style="font-size:0.85rem;">
        <b style="color:#0369a1;">IMD Rainfall Observation Zone</b><br>
        24h Accumulated: <b>${data.rainfall.amount}</b><br>
        Station: ${data.rainfall.station}<br>
        <small style="color:var(--muted);">${data.rainfall.radarStatus}</small>
      </div>
    `);

    // 4. Confirmed Road Closures
    closuresList.innerHTML = '';
    var closuresBadge = document.getElementById('closures-badge');
    if (closuresBadge) closuresBadge.textContent = data.closures.length + ' Confirmed';

    if (data.closures.length === 0) {
      closuresList.innerHTML = '<p style="font-size:0.82rem; color:var(--muted);">No confirmed closures in this district.</p>';
    } else {
      data.closures.forEach(function (c) {
        var closureIcon = L.divIcon({
          className: 'closure-icon-div',
          html: '<div style="background:#ea580c; color:#fff; width:26px; height:26px; border-radius:50%; display:grid; place-items:center; font-weight:bold; font-size:13px; border:2px solid #fff; box-shadow:0 3px 8px rgba(0,0,0,0.3);">✕</div>',
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        });

        var m = L.marker(c.coords, { icon: closureIcon })
          .addTo(layerGroups.closures)
          .bindPopup(`
            <div style="font-size:0.85rem;">
              <b style="color:#ea580c;">ROAD CLOSED: ${c.road}</b><br>
              <span>Condition: ${c.status}</span><br>
              <span>Verified By: <b>${c.agency}</b> (${c.timestamp})</span><br>
              <span style="color:#15803d; font-weight:600;">Alternative: ${c.alternative}</span>
            </div>
          `);

        // Sidebar row
        var row = document.createElement('div');
        row.className = 'road-item clickable-row';
        row.innerHTML = `
          <div style="flex:1;">
            <b style="color:#9a3412; font-size:0.84rem;">${c.road}</b>
            <div style="font-size:0.75rem; color:#7c2d12;">${c.status}</div>
            <div style="font-size:0.7rem; color:var(--muted); margin-top:2px;">Alt: ${c.alternative}</div>
          </div>
        `;
        row.addEventListener('click', function () {
          map.setView(c.coords, 15);
          m.openPopup();
        });
        closuresList.appendChild(row);
      });
    }

    // 5. Community Reports with Pending / Verified Filter
    renderReports();
  }

  function renderReports() {
    var data = DISTRICTS[currentDist];
    layerGroups.reports.clearLayers();
    reportsList.innerHTML = '';

    var filtered = data.reports.filter(function (r) {
      if (activeFilter === 'verified') return r.status.indexOf('Verified') !== -1;
      if (activeFilter === 'pending') return r.status.indexOf('Pending') !== -1;
      return true;
    });

    if (filtered.length === 0) {
      reportsList.innerHTML = '<p style="font-size:0.82rem; color:var(--muted); padding:0.4rem 0;">No reports match the selected filter.</p>';
      return;
    }

    filtered.forEach(function (r) {
      var isVer = r.status.indexOf('Verified') !== -1;
      var bg = isVer ? '#16a34a' : '#f59e0b';
      var sym = isVer ? '✓' : '!';
      var badgeClass = isVer ? 'verified' : 'pending';

      var repIcon = L.divIcon({
        className: 'rep-icon-div',
        html: `<div style="background:${bg}; color:#fff; width:22px; height:22px; border-radius:50%; display:grid; place-items:center; font-size:12px; font-weight:bold; border:2px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,0.2);">${sym}</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });

      var m = L.marker(r.coords, { icon: repIcon })
        .addTo(layerGroups.reports)
        .bindPopup(`
          <div style="font-size:0.85rem;">
            <b>${r.category}</b><br>
            <span class="verify-badge ${badgeClass}" style="display:inline-block; margin:3px 0;">${r.status}</span><br>
            <span>${r.desc}</span><br>
            <small style="color:var(--muted);">Location: ${r.location} • ${r.timestamp}</small>
          </div>
        `);

      // Sidebar item
      var item = document.createElement('div');
      item.className = 'report-item clickable-row';
      item.innerHTML = `
        <div class="report-item-head">
          <span class="report-category">${r.category}</span>
          <span class="verify-badge ${badgeClass}">${r.status}</span>
        </div>
        <div class="report-body" style="font-size:0.8rem;">${r.desc}</div>
        <div class="report-meta" style="font-size:0.72rem; margin-top:3px;">
          <span>${r.location}</span>
          <span>${r.timestamp}</span>
        </div>
      `;
      item.addEventListener('click', function () {
        map.setView(r.coords, 15);
        m.openPopup();
      });
      reportsList.appendChild(item);
    });
  }

  // Layer Checkbox Listeners
  toggleFlood.addEventListener('change', function () {
    if (toggleFlood.checked) map.addLayer(layerGroups.flood); else map.removeLayer(layerGroups.flood);
    document.getElementById('chip-flood').classList.toggle('active', toggleFlood.checked);
  });
  toggleRain.addEventListener('change', function () {
    if (toggleRain.checked) map.addLayer(layerGroups.rainfall); else map.removeLayer(layerGroups.rainfall);
    document.getElementById('chip-rainfall').classList.toggle('active', toggleRain.checked);
  });
  toggleClosures.addEventListener('change', function () {
    if (toggleClosures.checked) map.addLayer(layerGroups.closures); else map.removeLayer(layerGroups.closures);
    document.getElementById('chip-closures').classList.toggle('active', toggleClosures.checked);
  });
  toggleReports.addEventListener('change', function () {
    if (toggleReports.checked) map.addLayer(layerGroups.reports); else map.removeLayer(layerGroups.reports);
    document.getElementById('chip-reports').classList.toggle('active', toggleReports.checked);
  });

  // Report Filter Buttons
  document.querySelectorAll('.filter-tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.filter-tab-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      activeFilter = btn.getAttribute('data-filter');
      renderReports();
    });
  });

  // District Selection Change
  distSelect.addEventListener('change', function () {
    currentDist = distSelect.value;
    initMap();
    showToast('Loaded Flood Information Map for ' + DISTRICTS[currentDist].name);
  });

  // Modal Handlers
  var modal = document.getElementById('report-modal');
  var openModalBtn = document.getElementById('open-report-modal');
  var closeModalBtn = document.getElementById('close-modal-btn');
  var cancelModalBtn = document.getElementById('cancel-modal-btn');
  var form = document.getElementById('incident-form');

  openModalBtn.addEventListener('click', function () { modal.classList.add('active'); });
  function hideModal() { modal.classList.remove('active'); }
  closeModalBtn.addEventListener('click', hideModal);
  cancelModalBtn.addEventListener('click', hideModal);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var cat = document.getElementById('rep-cat').value;
    var loc = document.getElementById('rep-loc').value.trim();
    var desc = document.getElementById('rep-desc').value.trim();

    if (!loc || !desc) return;

    var center = DISTRICTS[currentDist].center;
    var newRep = {
      id: 'rep_' + Date.now(),
      category: cat,
      desc: desc,
      location: loc,
      status: 'Pending Ground Check',
      timestamp: 'Just now',
      coords: [center[0] + (Math.random() - 0.5) * 0.012, center[1] + (Math.random() - 0.5) * 0.012]
    };

    DISTRICTS[currentDist].reports.unshift(newRep);
    renderReports();
    form.reset();
    hideModal();
    showToast('Report submitted with "Pending Ground Check" status!');
  });

  // Start
  initMap();

})();
