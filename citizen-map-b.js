// ========================================================
// FloodGuard - Map B: Safe-Resource Map Controller
// Blueprint Reference: Section 2.5.2
// ========================================================

(function () {
  'use strict';

  var RESOURCES_DATABASE = {
    belagavi: {
      name: "Belagavi",
      center: [15.8497, 74.4977],
      zoom: 13,
      home: [15.8497, 74.4977],
      items: [
        {
          id: "res_b1",
          name: "Government Model High School Shelter",
          type: "Shelter",
          status: "Open",
          capacity: 250,
          occupancy: 110,
          distance: "1.2 km",
          coords: [15.8560, 74.5080],
          lastVerified: "Today at 12:30 IST by Rescue Team Head",
          verifiedBy: "EOC Sector Officer Patil",
          contact: "+91 831 240 7111",
          address: "Club Road, Near Central Ground, Belagavi",
          facilities: ["Dry Rations", "Clean Water", "First Aid", "Backup Generator"]
        },
        {
          id: "res_b2",
          name: "District Civil Hospital Emergency Trauma Ward",
          type: "Hospital",
          status: "Open",
          capacity: 120,
          occupancy: 45,
          distance: "2.8 km",
          coords: [15.8650, 74.5150],
          lastVerified: "Today at 13:10 IST by Health Officer",
          verifiedBy: "District Medical Superintendent",
          contact: "+91 831 242 0244",
          address: "Civil Hospital Compound, Dr. B.R. Ambedkar Road",
          facilities: ["24/7 ICU", "Surgical Triage", "Ambulance Station", "Snake Venom Kits"]
        },
        {
          id: "res_b3",
          name: "Tilakwadi Community Relief & Drinking Water Hub",
          type: "Water",
          status: "Open",
          capacity: 500,
          occupancy: 180,
          distance: "1.9 km",
          coords: [15.8420, 74.4920],
          lastVerified: "Today at 11:45 IST by Municipal Engineer",
          verifiedBy: "Belagavi City Corporation",
          contact: "+91 831 248 1900",
          address: "Deshmukh Road, 2nd Gate, Tilakwadi",
          facilities: ["Potable Water Tankers (10,000L)", "Community Kitchen", "Tarpaulin Packs"]
        },
        {
          id: "res_b4",
          name: "Camp Area Sports Complex Emergency Shelter",
          type: "Shelter",
          status: "Full",
          capacity: 300,
          occupancy: 300,
          distance: "3.4 km",
          coords: [15.8710, 74.5020],
          lastVerified: "Today at 13:00 IST by Shelter Coordinator",
          verifiedBy: "EOC Camp Command",
          contact: "+91 831 243 5500",
          address: "Cantonment Board Ground, Camp",
          facilities: ["Temporary Dormitory", "Sanitation Blocks", "Child Care Tent"]
        },
        {
          id: "res_b5",
          name: "Old Fort Municipal Primary School",
          type: "Shelter",
          status: "Closed",
          capacity: 150,
          occupancy: 0,
          distance: "2.4 km",
          coords: [15.8630, 74.5220],
          lastVerified: "Today at 10:00 IST by Field Inspector",
          verifiedBy: "EOC Assessment Team",
          contact: "+91 831 240 8899",
          address: "Fort Road, Belagavi",
          facilities: ["Closed due to localized boundary waterlogging"]
        }
      ]
    },
    cachar: {
      name: "Cachar",
      center: [24.8333, 92.7789],
      zoom: 12,
      home: [24.8333, 92.7789],
      items: [
        {
          id: "res_c1",
          name: "Silchar District College Relief Center",
          type: "Shelter",
          status: "Open",
          capacity: 400,
          occupancy: 210,
          distance: "1.5 km",
          coords: [24.8280, 92.7720],
          lastVerified: "Today at 11:15 IST by Assam SDRF",
          verifiedBy: "SDRF Silchar Base",
          contact: "+91 3842 245 101",
          address: "College Road, Silchar",
          facilities: ["Shelter", "Medical", "Boat Ferry"]
        },
        {
          id: "res_c2",
          name: "Silchar Civil Hospital Medical Camp",
          type: "Hospital",
          status: "Open",
          capacity: 180,
          occupancy: 120,
          distance: "2.2 km",
          coords: [24.8390, 92.7840],
          lastVerified: "Today at 12:00 IST by Health Dept",
          verifiedBy: "District Health Society",
          contact: "+91 3842 233 444",
          address: "Hospital Road, Silchar",
          facilities: ["Inpatient Beds", "Emergency Trauma"]
        }
      ]
    },
    patna: {
      name: "Patna",
      center: [25.5941, 85.1376],
      zoom: 12,
      home: [25.5941, 85.1376],
      items: [
        {
          id: "res_p1",
          name: "Patna Central Community Relief Camp",
          type: "Shelter",
          status: "Open",
          capacity: 350,
          occupancy: 40,
          distance: "2.1 km",
          coords: [25.6020, 85.1420],
          lastVerified: "Today at 09:30 IST by Disaster Authority",
          verifiedBy: "Patna Municipal Corporation",
          contact: "+91 612 222 5000",
          address: "Kankarbagh Main Road",
          facilities: ["Food Kits", "Drinking Water", "Dormitory"]
        }
      ]
    },
    ernakulam: {
      name: "Ernakulam",
      center: [9.9816, 76.2999],
      zoom: 12,
      home: [9.9816, 76.2999],
      items: [
        {
          id: "res_e1",
          name: "Aluva Government Boys High School Camp",
          type: "Shelter",
          status: "Open",
          capacity: 300,
          occupancy: 95,
          distance: "1.8 km",
          coords: [10.1080, 76.3520],
          lastVerified: "Today at 10:45 IST by Revenue Officer",
          verifiedBy: "Aluva Taluk Control Room",
          contact: "+91 484 262 4321",
          address: "Near Aluva Palace, Ernakulam",
          facilities: ["Safe High Ground", "Community Kitchen"]
        }
      ]
    },
    pune: {
      name: "Pune",
      center: [18.5204, 73.8567],
      zoom: 12,
      home: [18.5204, 73.8567],
      items: []
    }
  };

  var currentDist = 'belagavi';
  var selectedCategory = 'all';
  var selectedStatus = 'all';
  var searchQuery = '';
  var map = null;
  var markerMap = {};

  var distSelect = document.getElementById('map-b-district-select');
  var listContainer = document.getElementById('map-b-resources-list');
  var searchInput = document.getElementById('resource-search');
  var openCountEl = document.getElementById('stat-open-count');
  var spotsCountEl = document.getElementById('stat-spots-count');
  var totalBadge = document.getElementById('total-verified-badge');

  function initMap() {
    var data = RESOURCES_DATABASE[currentDist];
    if (map) {
      map.remove();
      markerMap = {};
    }

    map = L.map('map-b-canvas').setView(data.center, data.zoom);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    // Plot Citizen Home
    var homeIcon = L.divIcon({
      className: 'home-icon-div',
      html: '<div style="background:#2563eb; width:20px; height:20px; border-radius:50%; border:3px solid #fff; box-shadow:0 0 10px #2563eb;"></div>',
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });
    L.marker(data.home, { icon: homeIcon })
      .addTo(map)
      .bindPopup('<b>Your Saved Residence</b><br>Reference Location');

    syncResourcesFromBackend();
    renderResources();
  }

  function syncResourcesFromBackend() {
    if (!window.FloodGuardAPI) return;
    var distName = currentDist.charAt(0).toUpperCase() + currentDist.slice(1);
    window.FloodGuardAPI.request('/api/citizen/resources?district=' + encodeURIComponent(distName))
      .then(function (resp) {
        if (resp && Array.isArray(resp.resources) && resp.resources.length) {
          RESOURCES_DATABASE[currentDist].items = resp.resources.map(function (r) {
            var coords = r.location && r.location.coordinates ? r.location.coordinates : [74.4977, 15.8497];
            var st = r.operationalStatus === 'operational' ? 'Open' : (r.operationalStatus === 'full' ? 'Full' : 'Closed');
            return {
              id: r._id,
              name: r.resourceName,
              type: r.resourceType || 'shelter',
              status: st,
              address: r.district || distName,
              capacity: r.capacity || 100,
              occupancy: r.currentOccupancy || 0,
              phone: r.contactNumber || '112',
              verified: r.lastVerifiedAt ? new Date(r.lastVerifiedAt).toLocaleString('en-IN') : 'Verified by EOC',
              coords: [coords[1], coords[0]]
            };
          });
          renderResources();
        }
      })
      .catch(function () {});
  }

  function renderResources() {
    var data = RESOURCES_DATABASE[currentDist];
    listContainer.innerHTML = '';

    // Clear previous markers
    Object.keys(markerMap).forEach(function (k) {
      map.removeLayer(markerMap[k]);
    });
    markerMap = {};

    var filtered = data.items.filter(function (item) {
      var matchCat = (selectedCategory === 'all') || (item.type.indexOf(selectedCategory) !== -1);
      var matchStat = (selectedStatus === 'all') || (item.status === selectedStatus);
      var matchSearch = !searchQuery || (item.name.toLowerCase().indexOf(searchQuery.toLowerCase()) !== -1) ||
                        (item.address.toLowerCase().indexOf(searchQuery.toLowerCase()) !== -1);
      return matchCat && matchStat && matchSearch;
    });

    // Update stats
    var openCount = 0;
    var spotsCount = 0;
    data.items.forEach(function (it) {
      if (it.status === 'Open') {
        openCount++;
        spotsCount += Math.max(0, it.capacity - it.occupancy);
      }
    });

    if (openCountEl) openCountEl.textContent = openCount;
    if (spotsCountEl) spotsCountEl.textContent = spotsCount;
    if (totalBadge) totalBadge.textContent = data.items.length + ' Verified';

    if (filtered.length === 0) {
      listContainer.innerHTML = '<p style="color:var(--muted); font-size:0.84rem; padding:1rem 0; text-align:center;">No resources found matching the selected filters.</p>';
      return;
    }

    filtered.forEach(function (res) {
      // Determine colors by category and status
      var isHospital = res.type === 'Hospital';
      var isWater = res.type === 'Water';
      var isRelief = res.type === 'Relief';
      var isFull = res.status === 'Full';
      var isClosed = res.status === 'Closed';

      var bg = isClosed ? '#dc2626' : (isFull ? '#f59e0b' : (isHospital ? '#8b5cf6' : (isWater ? '#0284c7' : '#16a34a')));
      var symbol = isHospital ? '+' : (isWater ? '💧' : (isRelief ? '📦' : (isClosed ? '✕' : '⌂')));
      var statusClass = res.status.toLowerCase();

      // Occupancy percentage
      var pct = Math.min(100, Math.round((res.occupancy / res.capacity) * 100));
      var fillClass = isFull ? 'full' : (pct > 75 ? 'high' : '');

      // Create Leaflet Marker
      var resIcon = L.divIcon({
        className: 'custom-res-b-icon',
        html: `<div style="background:${bg}; color:#fff; width:28px; height:28px; border-radius:50%; display:grid; place-items:center; font-size:14px; font-weight:bold; border:2px solid #fff; box-shadow:0 3px 10px rgba(0,0,0,0.25);">${symbol}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      var marker = L.marker(res.coords, { icon: resIcon })
        .addTo(map)
        .bindPopup(`
          <div style="font-size:0.85rem; line-height:1.45;">
            <b style="color:var(--green-dark);">${res.name}</b><br>
            <span class="res-status-tag ${statusClass}" style="display:inline-block; margin:3px 0;">${res.status}</span> • <span>${res.type}</span><br>
            <span>Occupancy: <b>${res.occupancy} / ${res.capacity}</b> (${pct}%)</span><br>
            <span>Distance: <b>${res.distance}</b></span><br>
            <span style="font-size:0.75rem; color:var(--muted);">${res.address}</span><br>
            <div style="margin-top:6px; padding-top:4px; border-top:1px dashed #ccc; font-size:0.74rem;">
              <b style="color:var(--green);">✓ ${res.lastVerified}</b><br>
              <span style="color:var(--muted);">Auditor: ${res.verifiedBy}</span>
            </div>
            <div style="margin-top:8px;">
              <a href="citizen-evacuation.html?dest=${res.id}" class="btn-sm primary" style="font-size:0.74rem; display:inline-block;">
                Get Safe Route →
              </a>
            </div>
          </div>
        `);

      markerMap[res.id] = marker;

      // Render Card in Sidebar
      var card = document.createElement('div');
      card.className = 'resource-item clickable-row';
      card.innerHTML = `
        <div class="resource-item-head">
          <span class="res-name">${res.name}</span>
          <span class="res-status-tag ${statusClass}">${res.status}</span>
        </div>
        <div style="font-size:0.78rem; color:var(--muted); margin-bottom:4px;">
          ${res.type} • Distance: <b>${res.distance}</b>
        </div>
        <div class="capacity-meter-bar">
          <div class="capacity-fill ${fillClass}" style="width:${pct}%;"></div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--muted); margin-bottom:6px;">
          <span>Occupancy: <b>${res.occupancy} / ${res.capacity}</b></span>
          <span>${pct}% Filled</span>
        </div>
        <div style="margin-bottom:8px;">
          <span class="verified-stamp-badge">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            ${res.lastVerified}
          </span>
        </div>
        <div class="res-btn-row">
          <a href="citizen-evacuation.html?dest=${res.id}" class="btn-sm primary" style="flex:1; justify-content:center;">
            Get Route
          </a>
          <a href="tel:${res.contact.replace(/\\s/g, '')}" class="btn-sm" style="flex:1; justify-content:center;">
            Call (${res.contact})
          </a>
        </div>
      `;

      card.addEventListener('click', function (e) {
        // Prevent pan if clicking action buttons
        if (e.target.tagName === 'A' || e.target.closest('a')) return;
        map.setView(res.coords, 15);
        marker.openPopup();
      });

      listContainer.appendChild(card);
    });
  }

  // Category Filter Buttons
  document.querySelectorAll('.cat-chip-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.cat-chip-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      selectedCategory = btn.getAttribute('data-cat');
      renderResources();
    });
  });

  // Status Filter Buttons
  document.querySelectorAll('.status-tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.status-tab-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      selectedStatus = btn.getAttribute('data-status');
      renderResources();
    });
  });

  // Search input
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      searchQuery = searchInput.value.trim();
      renderResources();
    });
  }

  // District selector change
  if (distSelect) {
    distSelect.addEventListener('change', function () {
      currentDist = distSelect.value;
      initMap();
    });
  }

  initMap();

})();
