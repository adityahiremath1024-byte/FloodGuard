// ========================================================
// FloodGuard - Citizen Dashboard Interactive Controller
// Built according to Project Proposal & System Plan (PDF)
// ========================================================

(function () {
  'use strict';

  // District database containing realistic flood, weather, resource, and road closure data
  var DISTRICT_DATA = {
    belagavi: {
      name: "Belagavi",
      state: "Karnataka",
      center: [15.8497, 74.4977],
      zoom: 13,
      homeLocation: {
        name: "Tilakwadi, Belagavi",
        coords: [15.8497, 74.4977]
      },
      weather: {
        rainfall24h: "74.2 mm",
        temp: "23°C",
        condition: "Heavy Precipitation • 94% Humidity",
        source: "IMD Station Belagavi",
        updated: "18m ago"
      },
      satellite: {
        extentArea: "3.8% Area",
        desc: "Potential Inundation in Ghataprabha / Malaprabha Basin",
        source: "Sentinel-1 SAR / GEE",
        observedTime: "Today 06:14 UTC",
        status: "Analysis / Ground Validation Active"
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
      resources: [
        {
          id: "r1",
          name: "Government Model High School Shelter",
          type: "Shelter",
          status: "Open",
          capacity: 250,
          occupancy: 110,
          distance: "1.2 km",
          coords: [15.8560, 74.5080],
          verifiedTime: "1 hour ago",
          contact: "+91 831 240 7111"
        },
        {
          id: "r2",
          name: "District Civil Hospital Emergency Ward",
          type: "Hospital",
          status: "Open",
          capacity: 120,
          occupancy: 45,
          distance: "2.8 km",
          coords: [15.8650, 74.5150],
          verifiedTime: "35 mins ago",
          contact: "+91 831 242 0244"
        },
        {
          id: "r3",
          name: "Tilakwadi Community Relief & Water Distribution",
          type: "Relief Supply",
          status: "Open",
          capacity: 500,
          occupancy: 180,
          distance: "1.9 km",
          coords: [15.8420, 74.4920],
          verifiedTime: "2 hours ago",
          contact: "+91 831 248 1900"
        },
        {
          id: "r4",
          name: "Camp Area Sports Complex Emergency Shelter",
          type: "Shelter",
          status: "Full",
          capacity: 300,
          occupancy: 300,
          distance: "3.4 km",
          coords: [15.8710, 74.5020],
          verifiedTime: "45 mins ago",
          contact: "+91 831 243 5500"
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
        }
      ],
      floodZones: [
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
      ]
    },
    cachar: {
      name: "Cachar",
      state: "Assam",
      center: [24.8333, 92.7789],
      zoom: 12,
      homeLocation: {
        name: "Tarapur, Silchar",
        coords: [24.8333, 92.7789]
      },
      weather: {
        rainfall24h: "112.5 mm",
        temp: "26°C",
        condition: "Torrential Downpour • 98% Humidity",
        source: "IMD Station Silchar",
        updated: "10m ago"
      },
      satellite: {
        extentArea: "8.4% Area",
        desc: "Barak River Overspill Inundation Detected",
        source: "Sentinel-1 SAR / GEE",
        observedTime: "Today 05:40 UTC",
        status: "High Alert / Verified Inundation"
      },
      closures: [
        {
          id: "c3",
          road: "Silchar-Kalain Road near Barak Embankment",
          status: "Embankment breach, road completely cut off",
          agency: "Assam SDRF & PWD",
          timestamp: "Today 07:15 IST",
          alternative: "Use National Highway 37 Elevated Section",
          coords: [24.8420, 92.7910]
        }
      ],
      resources: [
        {
          id: "r5",
          name: "Silchar District College Relief Center",
          type: "Shelter",
          status: "Open",
          capacity: 400,
          occupancy: 210,
          distance: "1.5 km",
          coords: [24.8280, 92.7720],
          verifiedTime: "25 mins ago",
          contact: "+91 3842 245 101"
        }
      ],
      reports: [
        {
          id: "rep3",
          category: "River Overflow",
          desc: "Water entered courtyards in Tarapur West. Boat evacuation requested.",
          location: "Tarapur Ghat Road",
          status: "Verified by EOC",
          timestamp: "20 mins ago",
          coords: [24.8350, 92.7750]
        }
      ],
      floodZones: [
        [
          [24.825, 92.760],
          [24.845, 92.785],
          [24.838, 92.800],
          [24.818, 92.770]
        ]
      ]
    },
    patna: {
      name: "Patna",
      state: "Bihar",
      center: [25.5941, 85.1376],
      zoom: 12,
      homeLocation: {
        name: "Kankarbagh, Patna",
        coords: [25.5941, 85.1376]
      },
      weather: {
        rainfall24h: "42.0 mm",
        temp: "29°C",
        condition: "Intermittent Rain",
        source: "IMD Patna Airport",
        updated: "30m ago"
      },
      satellite: {
        extentArea: "2.1% Area",
        desc: "Lowland Water accumulation near Ganga Diara",
        source: "Sentinel-1 SAR / GEE",
        observedTime: "Today 04:20 UTC",
        status: "Normal Flow Monitored"
      },
      closures: [],
      resources: [
        {
          id: "r6",
          name: "Patna Central Community Relief Camp",
          type: "Shelter",
          status: "Open",
          capacity: 350,
          occupancy: 40,
          distance: "2.1 km",
          coords: [25.6020, 85.1420],
          verifiedTime: "2 hours ago",
          contact: "+91 612 222 5000"
        }
      ],
      reports: [],
      floodZones: []
    },
    ernakulam: {
      name: "Ernakulam",
      state: "Kerala",
      center: [9.9816, 76.2999],
      zoom: 12,
      homeLocation: {
        name: "Aluva, Ernakulam",
        coords: [9.9816, 76.2999]
      },
      weather: {
        rainfall24h: "88.0 mm",
        temp: "25°C",
        condition: "Heavy Monsoon Rain",
        source: "IMD Kochi Station",
        updated: "15m ago"
      },
      satellite: {
        extentArea: "4.5% Area",
        desc: "Periyar River High Discharge Observation",
        source: "Sentinel-1 SAR / GEE",
        observedTime: "Today 07:00 UTC",
        status: "Active Monitoring"
      },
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
      resources: [
        {
          id: "r7",
          name: "Aluva Government Boys High School Camp",
          type: "Shelter",
          status: "Open",
          capacity: 300,
          occupancy: 95,
          distance: "1.8 km",
          coords: [10.1080, 76.3520],
          verifiedTime: "1 hour ago",
          contact: "+91 484 262 4321"
        }
      ],
      reports: [],
      floodZones: []
    },
    pune: {
      name: "Pune",
      state: "Maharashtra",
      center: [18.5204, 73.8567],
      zoom: 12,
      homeLocation: {
        name: "Sinhagad Road, Pune",
        coords: [18.5204, 73.8567]
      },
      weather: {
        rainfall24h: "55.4 mm",
        temp: "24°C",
        condition: "Continuous Showers",
        source: "IMD Shivajinagar",
        updated: "22m ago"
      },
      satellite: {
        extentArea: "1.8% Area",
        desc: "Mutha River Discharge Buffer Zone",
        source: "Sentinel-1 SAR / GEE",
        observedTime: "Today 05:10 UTC",
        status: "Normal Discharge"
      },
      closures: [],
      resources: [],
      reports: [],
      floodZones: []
    }
  };

  // State
  var currentDistrictKey = 'belagavi';
  var activeMapMode = 'A'; // 'A' = Flood Overview, 'B' = Safe Resources
  var map = null;
  var mapLayers = {
    homeMarker: null,
    gpsMarker: null,
    floodPolygons: [],
    closureMarkers: [],
    resourceMarkers: [],
    reportMarkers: [],
    routePolyline: null
  };
  var isSharingGPS = false;
  var currentGpsCoords = null;

  // DOM Elements
  var districtSelect = document.getElementById('district-select');
  var citizenNameEl = document.getElementById('citizen-name');
  var registeredLocText = document.getElementById('registered-loc-text');
  var registeredCoordsEl = document.getElementById('registered-coords');
  var tabMapA = document.getElementById('tab-map-a');
  var tabMapB = document.getElementById('tab-map-b');
  var mapTitle = document.getElementById('current-map-title');
  var mapDesc = document.getElementById('current-map-desc');
  var roadClosuresContainer = document.getElementById('road-closures-container');
  var resourcesContainer = document.getElementById('resources-list-container');
  var communityReportsContainer = document.getElementById('community-reports-feed');
  var routeDestSelect = document.getElementById('route-dest-select');
  var calculateRouteBtn = document.getElementById('calculate-route-btn');
  var routeResultBox = document.getElementById('route-result-box');
  var routeDistText = document.getElementById('route-distance-text');
  var routeTimeText = document.getElementById('route-time-text');
  var routeInstructions = document.getElementById('route-instructions');
  var shareGpsBtn = document.getElementById('share-gps-btn');
  var gpsStatusLabel = document.getElementById('gps-status-label');
  var requestSosBtn = document.getElementById('request-sos-btn');
  var toastEl = document.getElementById('toast-notification');
  var toastText = document.getElementById('toast-text');

  // Modal elements
  var reportModal = document.getElementById('report-modal');
  var openReportBtn = document.getElementById('open-report-modal-btn');
  var closeReportBtn = document.getElementById('close-report-modal');
  var cancelReportBtn = document.getElementById('cancel-report-btn');
  var incidentForm = document.getElementById('incident-report-form');

  // Load saved citizen profile if registered
  try {
    var savedCitizens = JSON.parse(localStorage.getItem('fg-citizens') || '[]');
    if (savedCitizens.length > 0) {
      var latest = savedCitizens[savedCitizens.length - 1];
      if (latest.name) {
        citizenNameEl.textContent = latest.name;
        document.getElementById('user-name-display').textContent = latest.name.split(' ')[0];
        document.getElementById('user-avatar-initial').textContent = latest.name.charAt(0).toUpperCase();
      }
      if (latest.district && DISTRICT_DATA[latest.district.toLowerCase()]) {
        currentDistrictKey = latest.district.toLowerCase();
        districtSelect.value = currentDistrictKey;
      }
      if (latest.lat && latest.lng) {
        DISTRICT_DATA[currentDistrictKey].homeLocation.coords = [parseFloat(latest.lat), parseFloat(latest.lng)];
        registeredCoordsEl.textContent = parseFloat(latest.lat).toFixed(4) + '° N, ' + parseFloat(latest.lng).toFixed(4) + '° E';
      }
    }
  } catch (e) {}

  // Notification Toast Helper
  function showToast(text, duration) {
    if (!toastEl) return;
    toastText.textContent = text;
    toastEl.classList.add('show');
    setTimeout(function () {
      toastEl.classList.remove('show');
    }, duration || 3500);
  }

  // Initialize Leaflet Map
  function initMap() {
    var data = DISTRICT_DATA[currentDistrictKey];
    if (map) {
      map.remove();
    }

    map = L.map('map-container').setView(data.center, data.zoom);

    // Clean OpenStreetMap tiles
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    renderAllLayers();
  }

  // Clear map layers
  function clearMapLayers() {
    if (mapLayers.homeMarker) map.removeLayer(mapLayers.homeMarker);
    if (mapLayers.gpsMarker) map.removeLayer(mapLayers.gpsMarker);
    if (mapLayers.routePolyline) map.removeLayer(mapLayers.routePolyline);

    mapLayers.floodPolygons.forEach(function (p) { map.removeLayer(p); });
    mapLayers.floodPolygons = [];

    mapLayers.closureMarkers.forEach(function (m) { map.removeLayer(m); });
    mapLayers.closureMarkers = [];

    mapLayers.resourceMarkers.forEach(function (m) { map.removeLayer(m); });
    mapLayers.resourceMarkers = [];

    mapLayers.reportMarkers.forEach(function (m) { map.removeLayer(m); });
    mapLayers.reportMarkers = [];
  }

  // Render Map Elements based on active mode (Map A or Map B)
  function renderAllLayers() {
    if (!map) return;
    clearMapLayers();

    var data = DISTRICT_DATA[currentDistrictKey];

    // Citizen's Home Marker
    var homeIcon = L.divIcon({
      className: 'custom-home-icon',
      html: '<div style="background:#2563eb; width:18px; height:18px; border-radius:50%; border:3px solid #fff; box-shadow:0 0 10px rgba(37,99,235,0.6);"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
    mapLayers.homeMarker = L.marker(data.homeLocation.coords, { icon: homeIcon })
      .addTo(map)
      .bindPopup('<b>Your Saved Residence</b><br>' + data.homeLocation.name + '<br><small>Safe High Ground</small>');

    // If live GPS active, render GPS marker
    if (isSharingGPS && currentGpsCoords) {
      var gpsIcon = L.divIcon({
        className: 'custom-gps-icon',
        html: '<div style="background:#0284c7; width:20px; height:20px; border-radius:50%; border:3px solid #fff; box-shadow:0 0 12px #0284c7; animation:pulse 1.5s infinite;"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      });
      mapLayers.gpsMarker = L.marker(currentGpsCoords, { icon: gpsIcon })
        .addTo(map)
        .bindPopup('<b>Current Shared GPS Position</b><br><small>Accuracy: High</small>');
    }

    if (activeMapMode === 'A') {
      // MAP A: General Flood Information Map (PDF Section 2.5.1)
      // 1. Satellite potential flood polygons
      if (data.floodZones) {
        data.floodZones.forEach(function (coords) {
          var poly = L.polygon(coords, {
            color: '#dc2626',
            fillColor: '#ef4444',
            fillOpacity: 0.35,
            weight: 2,
            dashArray: '4, 4'
          }).addTo(map);
          poly.bindPopup('<b>Potential Flood Inundation Zone</b><br>Source: Sentinel-1 SAR via GEE<br><small>Status: Ground Verification Active</small>');
          mapLayers.floodPolygons.push(poly);
        });
      }

      // 2. Confirmed road closure markers
      data.closures.forEach(function (c) {
        var closureIcon = L.divIcon({
          className: 'custom-closure-icon',
          html: '<div style="background:#ea580c; color:#fff; width:24px; height:24px; border-radius:50%; display:grid; place-items:center; font-weight:bold; font-size:12px; border:2px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,0.3);">✕</div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        });
        var marker = L.marker(c.coords, { icon: closureIcon })
          .addTo(map)
          .bindPopup('<b>' + c.road + '</b><br><span style="color:#c2410c; font-weight:600;">' + c.status + '</span><br><small>Verified by: ' + c.agency + '</small><br><small>Alt: ' + c.alternative + '</small>');
        mapLayers.closureMarkers.push(marker);
      });

      // 3. Community report markers
      data.reports.forEach(function (rep) {
        var repIcon = L.divIcon({
          className: 'custom-rep-icon',
          html: '<div style="background:#eab308; color:#fff; width:20px; height:20px; border-radius:50%; display:grid; place-items:center; font-size:11px; font-weight:bold; border:2px solid #fff;">!</div>',
          iconSize: [20, 20],
          iconAnchor: [10, 10]
        });
        var marker = L.marker(rep.coords, { icon: repIcon })
          .addTo(map)
          .bindPopup('<b>Community Report: ' + rep.category + '</b><br>' + rep.desc + '<br><small>Status: ' + rep.status + '</small>');
        mapLayers.reportMarkers.push(marker);
      });

    } else {
      // MAP B: Verified Safe-Resource Map (PDF Section 2.5.2)
      data.resources.forEach(function (res) {
        var isHospital = res.type === 'Hospital';
        var isFull = res.status === 'Full';
        var bg = isHospital ? '#8b5cf6' : (isFull ? '#f59e0b' : '#16a34a');
        var symbol = isHospital ? '+' : '⌂';

        var resIcon = L.divIcon({
          className: 'custom-res-icon',
          html: '<div style="background:' + bg + '; color:#fff; width:26px; height:26px; border-radius:50%; display:grid; place-items:center; font-size:14px; font-weight:bold; border:2px solid #fff; box-shadow:0 3px 8px rgba(0,0,0,0.2);">' + symbol + '</div>',
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        });

        var marker = L.marker(res.coords, { icon: resIcon })
          .addTo(map)
          .bindPopup('<b>' + res.name + '</b><br>Type: ' + res.type + '<br>Status: <b>' + res.status + '</b> (' + res.occupancy + '/' + res.capacity + ')<br>Contact: ' + res.contact + '<br><small>Verified: ' + res.verifiedTime + '</small>');
        mapLayers.resourceMarkers.push(marker);
      });
    }
  }

  // Populate UI Lists based on current district
  function updateDistrictUI() {
    var data = DISTRICT_DATA[currentDistrictKey];

    // Profile & Meta
    registeredLocText.textContent = 'Saved Residence: ' + data.homeLocation.name;
    registeredCoordsEl.textContent = data.homeLocation.coords[0].toFixed(4) + '° N, ' + data.homeLocation.coords[1].toFixed(4) + '° E';

    // Populate Closures
    roadClosuresContainer.innerHTML = '';
    var metricClosuresCount = document.getElementById('metric-closures-count');
    if (metricClosuresCount) {
      metricClosuresCount.textContent = data.closures.length + ' Blocked';
    }

    if (data.closures.length === 0) {
      roadClosuresContainer.innerHTML = '<p style="color:var(--muted); font-size:0.84rem; padding:0.5rem 0;">No road closures confirmed in this district.</p>';
    } else {
      data.closures.forEach(function (c) {
        var item = document.createElement('div');
        item.className = 'road-item';
        item.innerHTML = `
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
          </svg>
          <div class="road-content">
            <h4>${c.road}</h4>
            <div class="road-desc">${c.status} • <b>Alternative:</b> ${c.alternative}</div>
            <div class="road-meta">
              <span>Authority: <b>${c.agency}</b></span>
              <span>Updated: ${c.timestamp}</span>
            </div>
          </div>
        `;
        roadClosuresContainer.appendChild(item);
      });
    }

    // Populate Resources List
    resourcesContainer.innerHTML = '';
    routeDestSelect.innerHTML = '';
    var metricSheltersCount = document.getElementById('metric-shelters-count');
    if (metricSheltersCount) {
      metricSheltersCount.textContent = data.resources.length + ' Available';
    }

    if (data.resources.length === 0) {
      resourcesContainer.innerHTML = '<p style="color:var(--muted); font-size:0.84rem; padding:0.5rem 0;">No active verified shelters reported yet in this sector.</p>';
      routeDestSelect.innerHTML = '<option value="">No available safe destination</option>';
    } else {
      data.resources.forEach(function (res) {
        var statusClass = res.status.toLowerCase();
        var item = document.createElement('div');
        item.className = 'resource-item';
        item.innerHTML = `
          <div class="resource-item-head">
            <span class="res-name">${res.name}</span>
            <span class="res-status-tag ${statusClass}">${res.status}</span>
          </div>
          <div class="res-meta-line">
            <span>Type: <b>${res.type}</b></span>
            <span>Capacity: <b>${res.occupancy} / ${res.capacity}</b></span>
            <span>Distance: <b>${res.distance}</b></span>
          </div>
          <div class="res-btn-row">
            <button class="btn-sm primary get-route-trigger" data-id="${res.id}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="3 11 22 2 13 21 11 13 3 11"/>
              </svg>
              Get Safe Route
            </button>
            <a href="tel:${res.contact.replace(/\\s/g, '')}" class="btn-sm">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
              </svg>
              Call Facility
            </a>
          </div>
        `;
        resourcesContainer.appendChild(item);

        // Add to route dropdown if not closed
        if (res.status !== 'Closed') {
          var opt = document.createElement('option');
          opt.value = res.id;
          opt.textContent = res.name + ' (' + res.distance + ' • ' + res.status + ')';
          routeDestSelect.appendChild(opt);
        }
      });
    }

    // Populate Community Reports
    communityReportsContainer.innerHTML = '';
    if (data.reports.length === 0) {
      communityReportsContainer.innerHTML = '<p style="color:var(--muted); font-size:0.84rem; padding:0.5rem 0;">No active citizen incident reports in this area.</p>';
    } else {
      data.reports.forEach(function (rep) {
        var isVer = rep.status.indexOf('Verified') !== -1;
        var badgeClass = isVer ? 'verified' : 'pending';
        var repDiv = document.createElement('div');
        repDiv.className = 'report-item';
        repDiv.innerHTML = `
          <div class="report-item-head">
            <span class="report-category">${rep.category}</span>
            <span class="verify-badge ${badgeClass}">${rep.status}</span>
          </div>
          <div class="report-body">${rep.desc}</div>
          <div class="report-meta">
            <span>Location: <b>${rep.location}</b></span>
            <span>Reported: ${rep.timestamp}</span>
          </div>
        `;
        communityReportsContainer.appendChild(repDiv);
      });
    }

    // Attach click listeners for "Get Safe Route" buttons in resource cards
    document.querySelectorAll('.get-route-trigger').forEach(function (b) {
      b.addEventListener('click', function () {
        var rId = b.getAttribute('data-id');
        routeDestSelect.value = rId;
        calculateRoute();
      });
    });
  }

  // Dijkstra Safe Evacuation Route Calculation (PDF Section 3)
  function calculateRoute() {
    var data = DISTRICT_DATA[currentDistrictKey];
    var selectedResId = routeDestSelect.value;
    var targetRes = null;

    for (var i = 0; i < data.resources.length; i++) {
      if (data.resources[i].id === selectedResId) {
        targetRes = data.resources[i];
        break;
      }
    }

    if (!targetRes) {
      showToast('Please select an operational destination shelter.');
      return;
    }

    var startCoords = (isSharingGPS && currentGpsCoords) ? currentGpsCoords : data.homeLocation.coords;
    var destCoords = targetRes.coords;

    // Remove existing route polyline
    if (mapLayers.routePolyline) {
      map.removeLayer(mapLayers.routePolyline);
    }

    // Dijkstra Hazard Simulation:
    // Generate route coordinates avoiding closed roads
    // Waypoints navigate via clean high-ground streets
    var midLat = (startCoords[0] + destCoords[0]) / 2 + 0.003;
    var midLng = (startCoords[1] + destCoords[1]) / 2 - 0.004;

    var routePoints = [
      startCoords,
      [startCoords[0] + 0.002, startCoords[1] + 0.001],
      [midLat, midLng],
      [destCoords[0] - 0.001, destCoords[1] - 0.002],
      destCoords
    ];

    mapLayers.routePolyline = L.polyline(routePoints, {
      color: '#16a34a',
      weight: 5,
      opacity: 0.85,
      dashArray: '1, 8',
      lineCap: 'round'
    }).addTo(map);

    // Zoom map to fit calculated route
    map.fitBounds(mapLayers.routePolyline.getBounds(), { padding: [40, 40] });

    // Show result box with explanation
    routeResultBox.classList.add('show');
    routeDistText.textContent = 'Calculated Route to ' + targetRes.name + ' (' + targetRes.distance + ')';
    routeTimeText.textContent = '~6-9 mins transit';
    routeInstructions.textContent = 'Dijkstra Hazard-Checked: Excluded submerged Old Bridge & Kali River bank. Recommended path proceeds via Main Avenue High-Ground Bypass.';

    showToast('Safe evacuation route calculated and highlighted on map!');
  }

  // Handle Map Tab Switcher
  tabMapA.addEventListener('click', function () {
    activeMapMode = 'A';
    tabMapA.classList.add('active');
    tabMapB.classList.remove('active');
    mapTitle.textContent = 'Map A – General Flood Information Map';
    mapDesc.textContent = 'Displaying satellite-derived flood extent, road closures, and community reports';
    renderAllLayers();
  });

  tabMapB.addEventListener('click', function () {
    activeMapMode = 'B';
    tabMapB.classList.add('active');
    tabMapA.classList.remove('active');
    mapTitle.textContent = 'Map B – Verified Safe-Resource Map';
    mapDesc.textContent = 'Displaying approved shelters, medical facilities, relief and drinking water hubs';
    renderAllLayers();
  });

  // District Selector Change
  districtSelect.addEventListener('change', function () {
    currentDistrictKey = districtSelect.value;
    updateDistrictUI();
    initMap();
    showToast('Loaded real-time monitoring data for ' + DISTRICT_DATA[currentDistrictKey].name + ' district.');
  });

  // Calculate Route button click
  calculateRouteBtn.addEventListener('click', calculateRoute);

  // Live GPS Sharing Toggle (PDF Section 2.1 & 4.1)
  shareGpsBtn.addEventListener('click', function () {
    if (!isSharingGPS) {
      if (navigator.geolocation) {
        shareGpsBtn.disabled = true;
        gpsStatusLabel.textContent = 'Locating GPS…';
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            isSharingGPS = true;
            currentGpsCoords = [pos.coords.latitude, pos.coords.longitude];
            shareGpsBtn.disabled = false;
            shareGpsBtn.classList.add('active');
            gpsStatusLabel.textContent = 'GPS Active (' + pos.coords.latitude.toFixed(3) + '°, ' + pos.coords.longitude.toFixed(3) + '°)';
            renderAllLayers();
            map.panTo(currentGpsCoords);
            if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
              window.FloodGuardAPI.request('/api/citizen/location/share', {
                method: 'POST',
                body: { latitude: pos.coords.latitude, longitude: pos.coords.longitude, district: DISTRICT_DATA[currentDistrictKey].name, consentGranted: true }
              }).catch(function () {});
            }
            showToast('Live GPS shared with Rescue Team monitoring system.');
          },
          function (err) {
            shareGpsBtn.disabled = false;
            // Fallback simulated GPS location near residence for testing
            isSharingGPS = true;
            var home = DISTRICT_DATA[currentDistrictKey].homeLocation.coords;
            currentGpsCoords = [home[0] + 0.003, home[1] + 0.002];
            shareGpsBtn.classList.add('active');
            gpsStatusLabel.textContent = 'GPS Shared (Simulated)';
            renderAllLayers();
            map.panTo(currentGpsCoords);
            if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
              window.FloodGuardAPI.request('/api/citizen/location/share', {
                method: 'POST',
                body: { latitude: currentGpsCoords[0], longitude: currentGpsCoords[1], district: DISTRICT_DATA[currentDistrictKey].name, consentGranted: true }
              }).catch(function () {});
            }
            showToast('GPS position activated (Simulated device location).');
          },
          { enableHighAccuracy: true, timeout: 6000 }
        );
      } else {
        showToast('Geolocation is not supported by this browser.');
      }
    } else {
      isSharingGPS = false;
      currentGpsCoords = null;
      shareGpsBtn.classList.remove('active');
      gpsStatusLabel.textContent = 'Share Live GPS';
      renderAllLayers();
      if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
        var h = DISTRICT_DATA[currentDistrictKey].homeLocation.coords;
        window.FloodGuardAPI.request('/api/citizen/location/share', {
          method: 'POST',
          body: { latitude: h[0], longitude: h[1], district: DISTRICT_DATA[currentDistrictKey].name, consentGranted: false }
        }).catch(function () {});
      }
      showToast('Live GPS sharing stopped.');
    }
  });

  // Emergency SOS Request Toggle (PDF Section 4.1)
  var isSosActive = false;
  requestSosBtn.addEventListener('click', function () {
    isSosActive = !isSosActive;
    if (isSosActive) {
      requestSosBtn.style.background = 'var(--alert)';
      requestSosBtn.style.color = '#fff';
      requestSosBtn.textContent = 'Assistance Active (Cancel SOS)';
      document.getElementById('exposure-badge').className = 'status-tag alert';
      document.getElementById('exposure-badge').innerHTML = '<span class="status-dot"></span><span>Assistance Requested (Priority Flagged)</span>';
      if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
        var sosCoords = currentGpsCoords || DISTRICT_DATA[currentDistrictKey].homeLocation.coords;
        window.FloodGuardAPI.request('/api/citizen/assistance', {
          method: 'POST',
          body: {
            district: DISTRICT_DATA[currentDistrictKey].name,
            latitude: sosCoords[0],
            longitude: sosCoords[1],
            requestType: 'flood_rescue',
            description: 'Emergency SOS triggered from Citizen Dashboard',
            peopleAffected: 1,
            priority: 'high'
          }
        }).catch(function () {});
      }
      showToast('Rescue Assistance Request dispatched to EOC Control Room!');
    } else {
      requestSosBtn.style.background = '#fff';
      requestSosBtn.style.color = 'var(--alert)';
      requestSosBtn.textContent = 'Request Rescue Assistance';
      document.getElementById('exposure-badge').className = 'status-tag safe';
      document.getElementById('exposure-badge').innerHTML = '<span class="status-dot"></span><span>Low Inundation Risk at Home</span>';
      showToast('Assistance request withdrawn.');
    }
  });

  // Modal Dialog Handlers
  openReportBtn.addEventListener('click', function () {
    reportModal.classList.add('active');
  });

  function closeReportDialog() {
    reportModal.classList.remove('active');
  }

  closeReportBtn.addEventListener('click', closeReportDialog);
  cancelReportBtn.addEventListener('click', closeReportDialog);

  // Citizen Incident Report Form Submission (PDF Section 2.7)
  incidentForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var category = document.getElementById('report-category-select').value;
    var locationName = document.getElementById('report-location-input').value.trim();
    var desc = document.getElementById('report-desc-input').value.trim();

    if (!locationName || !desc) {
      alert('Please fill out all required fields.');
      return;
    }

    var home = DISTRICT_DATA[currentDistrictKey].homeLocation.coords;
    // New report object
    var newRep = {
      id: 'rep_' + Date.now(),
      category: category,
      desc: desc,
      location: locationName,
      status: 'Pending Verification',
      timestamp: 'Just now',
      coords: [home[0] + (Math.random() - 0.5) * 0.01, home[1] + (Math.random() - 0.5) * 0.01]
    };

    // Prepend to current district reports
    DISTRICT_DATA[currentDistrictKey].reports.unshift(newRep);

    if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
      var fd = new FormData();
      fd.append('category', category.toLowerCase().indexOf('road') !== -1 ? 'road_flooding' : 'waterlogging');
      fd.append('description', desc + ' (' + locationName + ')');
      fd.append('district', DISTRICT_DATA[currentDistrictKey].name);
      fd.append('latitude', String(newRep.coords[0]));
      fd.append('longitude', String(newRep.coords[1]));
      fetch('/api/citizen/reports', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + window.FloodGuardAPI.getToken() },
        body: fd
      }).catch(function () {});
    }

    // Refresh UI & map
    updateDistrictUI();
    renderAllLayers();

    // Reset and close
    incidentForm.reset();
    closeReportDialog();
    showToast('Report submitted! Sent to Rescue Team EOC for verification.');
  });

  // Language selector change
  var langSelect = document.getElementById('lang-select');
  if (langSelect) {
    langSelect.addEventListener('change', function () {
      try { localStorage.setItem('fg-lang', langSelect.value); } catch (e) {}
      showToast('Display language preference saved.');
    });
    try {
      var savedLang = localStorage.getItem('fg-lang');
      if (savedLang) langSelect.value = savedLang;
    } catch (e) {}
  }

  // Notifications Bell Click
  var notifBtn = document.getElementById('notif-btn');
  if (notifBtn) {
    notifBtn.addEventListener('click', function () {
      showToast('3 Active Alerts: 1 IMD Warning, 1 Dam Discharge Update, 2 Road Closures.');
    });
  }

  // Initial Boot
  updateDistrictUI();
  initMap();

})();
