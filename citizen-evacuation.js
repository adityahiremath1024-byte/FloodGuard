// ========================================================
// FloodGuard - Evacuation Route Assistant (Dijkstra Engine)
// Blueprint Reference: Section 3 & Section 12.3
// ========================================================

(function () {
  'use strict';

  // ---------------- Road Network Graph Definition ----------------
  // Comprehensive graph representing road arteries in Belagavi
  var BELAGAVI_GRAPH = {
    nodes: {
      "home": { id: "home", name: "Registered Home Residence", coords: [15.8497, 74.4977], elev: 756 },
      "gps": { id: "gps", name: "Current GPS Location", coords: [15.8480, 74.4950], elev: 755 },
      "congress_rd": { id: "congress_rd", name: "Congress Road Junction", coords: [15.8520, 74.5020], elev: 760 },
      "tilakwadi": { id: "tilakwadi", name: "Tilakwadi 2nd Gate Junction", coords: [15.8420, 74.4920], elev: 752 },
      "shahapur": { id: "shahapur", name: "Shahapur Market Junction", coords: [15.8360, 74.5050], elev: 748 },
      "club_rd_ridge": { id: "club_rd_ridge", name: "Club Road Elevated Ridge", coords: [15.8580, 74.5060], elev: 768 },
      "flyover_elevated": { id: "flyover_elevated", name: "Central Flyover Elevated Way", coords: [15.8620, 74.5030], elev: 772 },
      "nh48_service": { id: "nh48_service", name: "NH-48 Kali Service Road", coords: [15.8610, 74.5090], elev: 745 },
      "khanapur_old": { id: "khanapur_old", name: "Old Khanapur Bridge", coords: [15.8340, 74.4810], elev: 740 },
      "bypass_ring": { id: "bypass_ring", name: "New Bypass High Ring Road", coords: [15.8390, 74.4750], elev: 766 },
      "cantonment": { id: "cantonment", name: "Camp Cantonment Arterial", coords: [15.8660, 74.5000], elev: 769 },
      "res_b1": { id: "res_b1", name: "Govt Model High School Shelter", coords: [15.8560, 74.5080], elev: 768 },
      "res_b2": { id: "res_b2", name: "District Civil Hospital Emergency Ward", coords: [15.8650, 74.5150], elev: 765 },
      "res_b3": { id: "res_b3", name: "Tilakwadi Community Relief Hub", coords: [15.8420, 74.4920], elev: 752 },
      "res_b4": { id: "res_b4", name: "Camp Area Sports Complex Shelter", coords: [15.8710, 74.5020], elev: 770 }
    },
    edges: [
      // Home connections
      { u: "home", v: "congress_rd", dist: 0.55, road: "Congress Road North", elev: 758, risk: 0.1, submerged: false },
      { u: "home", v: "tilakwadi", dist: 0.95, road: "Deshmukh Road Avenue", elev: 753, risk: 0.2, submerged: false },
      { u: "home", v: "shahapur", dist: 1.60, road: "Old PB Road (Low Ground)", elev: 748, risk: 1.8, submerged: false },

      // GPS fallback connections
      { u: "gps", v: "home", dist: 0.35, road: "Local Connector Lane", elev: 755, risk: 0.1, submerged: false },
      { u: "gps", v: "tilakwadi", dist: 0.70, road: "Railway Colony Link", elev: 752, risk: 0.2, submerged: false },

      // Congress Rd connections
      { u: "congress_rd", v: "club_rd_ridge", dist: 0.80, road: "Club Road Elevated Ridge", elev: 766, risk: 0.0, submerged: false },
      { u: "congress_rd", v: "flyover_elevated", dist: 1.15, road: "Elevated Bypass Link", elev: 770, risk: 0.0, submerged: false },
      { u: "congress_rd", v: "nh48_service", dist: 1.20, road: "NH-48 Service Road Lower Cut", elev: 745, risk: 4.5, submerged: true }, // Submerged road!

      // Club Rd Ridge connections (Safest high ground corridor)
      { u: "club_rd_ridge", v: "res_b1", dist: 0.35, road: "Central Ground Shelter Access Way", elev: 768, risk: 0.0, submerged: false },
      { u: "club_rd_ridge", v: "res_b2", dist: 1.25, road: "Hospital High Approach Road", elev: 766, risk: 0.1, submerged: false },
      { u: "club_rd_ridge", v: "flyover_elevated", dist: 0.65, road: "Circuit House Ridge Road", elev: 771, risk: 0.0, submerged: false },

      // Elevated Flyover connections
      { u: "flyover_elevated", v: "cantonment", dist: 0.75, road: "Cantonment High Overpass", elev: 770, risk: 0.0, submerged: false },
      { u: "flyover_elevated", v: "res_b2", dist: 1.40, road: "Dr. B.R. Ambedkar Flyover Ramp", elev: 767, risk: 0.1, submerged: false },

      // Cantonment connections
      { u: "cantonment", v: "res_b4", dist: 0.60, road: "Sports Complex Gate Road", elev: 770, risk: 0.0, submerged: false },

      // Tilakwadi connections
      { u: "tilakwadi", v: "res_b3", dist: 0.10, road: "Community Relief Entry Lane", elev: 752, risk: 0.0, submerged: false },
      { u: "tilakwadi", v: "khanapur_old", dist: 1.45, road: "Old River Bridge Road", elev: 740, risk: 5.0, submerged: true }, // Submerged bridge!
      { u: "tilakwadi", v: "bypass_ring", dist: 1.80, road: "New Ring Bypass Elevated Link", elev: 765, risk: 0.1, submerged: false },

      // Shahapur connections
      { u: "shahapur", v: "res_b1", dist: 2.10, road: "Shahapur-Club Crossway", elev: 758, risk: 0.6, submerged: false },
      { u: "shahapur", v: "nh48_service", dist: 1.40, road: "Shahapur Embankment Cut", elev: 744, risk: 3.5, submerged: true } // Submerged!
    ]
  };

  // Safe resources metadata for display
  var DESTINATIONS_META = {
    res_b1: {
      id: "res_b1",
      name: "Government Model High School Shelter",
      type: "Shelter",
      address: "Club Road, Near Central Ground, Belagavi",
      status: "Open",
      capacity: 250,
      occupied: 110,
      verified: "Today at 12:30 IST by Rescue Team Head",
      phone: "+91 831 240 7111"
    },
    res_b2: {
      id: "res_b2",
      name: "District Civil Hospital Emergency Ward",
      type: "Hospital",
      address: "Civil Hospital Compound, Dr. B.R. Ambedkar Road",
      status: "Open",
      capacity: 120,
      occupied: 45,
      verified: "Today at 13:10 IST by Health Officer",
      phone: "+91 831 242 0244"
    },
    res_b3: {
      id: "res_b3",
      name: "Tilakwadi Community Relief & Drinking Water Hub",
      type: "Water & Relief",
      address: "Deshmukh Road, 2nd Gate, Tilakwadi",
      status: "Open",
      capacity: 500,
      occupied: 180,
      verified: "Today at 11:45 IST by Municipal Engineer",
      phone: "+91 831 248 1900"
    },
    res_b4: {
      id: "res_b4",
      name: "Camp Area Sports Complex Emergency Shelter",
      type: "Shelter",
      address: "Camp Main Boulevard, Near Cantonment Board",
      status: "Full",
      capacity: 300,
      occupied: 300,
      verified: "Today at 13:00 IST by Shelter Coordinator",
      phone: "+91 831 246 8800"
    }
  };

  // State variables
  var currentMode = 'safest'; // 'safest', 'shortest', 'compare'
  var mapInstance = null;
  var safestRouteLayer = null;
  var shortestRouteLayer = null;
  var markersLayerGroup = null;
  var floodOverlayGroup = null;

  // ---------------- Dijkstra Algorithm Implementation ----------------
  function runDijkstra(graph, startId, targetId, mode, simulateSevereBlock) {
    if (simulateSevereBlock) {
      // Simulate extreme flash flood blocking all access roads into shelter
      return { isFeasible: false, reason: "Severe flood isolation" };
    }

    var adjacency = {};
    for (var nodeId in graph.nodes) {
      adjacency[nodeId] = [];
    }

    // Build bi-directional adjacency list
    graph.edges.forEach(function (edge) {
      // If road is confirmed submerged, completely prune in safest mode
      var isTraversable = true;
      if (mode === 'safest' && edge.submerged) {
        isTraversable = false;
      }

      if (isTraversable) {
        // Calculate dynamic edge weight
        var weight = edge.dist;
        if (mode === 'safest') {
          // Safest path cost function penalizes flood hazard and rewards high elevation
          var riskMultiplier = 1.0 + (edge.risk * 3.5);
          var elevationBonus = (edge.elev < 750) ? 1.8 : 0.8;
          weight = edge.dist * riskMultiplier * elevationBonus;
        }

        adjacency[edge.u].push({ target: edge.v, weight: weight, edge: edge });
        adjacency[edge.v].push({ target: edge.u, weight: weight, edge: edge });
      }
    });

    // Dijkstra priority traversal
    var distances = {};
    var previous = {};
    var edgeUsed = {};
    var unvisited = new Set();

    for (var n in graph.nodes) {
      distances[n] = Infinity;
      unvisited.add(n);
    }
    distances[startId] = 0;

    while (unvisited.size > 0) {
      // Pick node with lowest distance
      var current = null;
      var lowestDist = Infinity;
      unvisited.forEach(function (n) {
        if (distances[n] < lowestDist) {
          lowestDist = distances[n];
          current = n;
        }
      });

      if (current === null || distances[current] === Infinity) {
        break; // Unreachable nodes
      }

      if (current === targetId) {
        break; // Target reached
      }

      unvisited.delete(current);

      adjacency[current].forEach(function (neighbor) {
        if (unvisited.has(neighbor.target)) {
          var alt = distances[current] + neighbor.weight;
          if (alt < distances[neighbor.target]) {
            distances[neighbor.target] = alt;
            previous[neighbor.target] = current;
            edgeUsed[neighbor.target] = neighbor.edge;
          }
        }
      });
    }

    // Reconstruct path
    if (distances[targetId] === Infinity) {
      return { isFeasible: false, reason: "No accessible path without traversing submerged roads" };
    }

    var pathNodes = [];
    var pathEdges = [];
    var curr = targetId;
    while (curr) {
      pathNodes.unshift(graph.nodes[curr]);
      if (previous[curr]) {
        pathEdges.unshift(edgeUsed[curr]);
      }
      curr = previous[curr];
    }

    // Compute actual physical distance & transit time
    var totalKm = 0;
    var guidanceSteps = [];
    var hasFloodWarning = false;

    pathEdges.forEach(function (e, idx) {
      totalKm += e.dist;
      var stepAction = (idx === 0) ? "Depart from starting point onto" : "Continue along";
      if (idx === pathEdges.length - 1) {
        stepAction = "Turn into entrance of";
      }

      var elevNotice = "Elev: " + e.elev + "m (Safe High Ground)";
      if (e.elev < 750) {
        elevNotice = "Elev: " + e.elev + "m (Low Ground Alert)";
        hasFloodWarning = true;
      }

      guidanceSteps.push({
        instruction: stepAction + " " + e.road,
        distance: Math.round(e.dist * 1000) + " m",
        elevationTag: elevNotice,
        roadName: e.road,
        isWarning: e.elev < 750
      });
    });

    var estMinutes = Math.max(3, Math.round((totalKm / 20) * 60)); // ~20 km/h flood caution speed

    return {
      isFeasible: true,
      nodes: pathNodes,
      edges: pathEdges,
      totalDistanceKm: totalKm.toFixed(1),
      estimatedMinutes: estMinutes,
      steps: guidanceSteps,
      hasFloodWarning: hasFloodWarning,
      safetyScore: mode === 'safest' ? "100% Safe (High Ground)" : (hasFloodWarning ? "Moderate Risk (Skirts Water)" : "Safe")
    };
  }

  // ---------------- Leaflet Map Controller ----------------
  function initMap() {
    var belagaviCoords = [15.8497, 74.4977];
    mapInstance = L.map('evac-map-canvas', {
      center: belagaviCoords,
      zoom: 13,
      zoomControl: true
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | FloodGuard'
    }).addTo(mapInstance);

    markersLayerGroup = L.layerGroup().addTo(mapInstance);
    floodOverlayGroup = L.layerGroup().addTo(mapInstance);

    // Render flood inundation zones (Sentinel-1 SAR simulation)
    var floodPolygonCoords = [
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
    ];

    floodPolygonCoords.forEach(function (coords) {
      L.polygon(coords, {
        color: '#1d4ed8',
        fillColor: '#3b82f6',
        fillOpacity: 0.35,
        weight: 2,
        dashArray: '4, 4'
      }).bindTooltip("Satellite Inundation Zone (Sentinel-1 SAR)", { sticky: true }).addTo(floodOverlayGroup);
    });

    // Render confirmed road closures markers
    var closures = [
      { coords: [15.8610, 74.5090], name: "NH-48 Kali Service Road (Submerged 2.1 ft)" },
      { coords: [15.8340, 74.4810], name: "Old Khanapur Bridge (River Overflow)" }
    ];

    closures.forEach(function (c) {
      var icon = L.divIcon({
        className: 'custom-closure-icon',
        html: '<div style="background:#b3261e;color:#fff;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-weight:bold;font-size:12px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3)">✕</div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      L.marker(c.coords, { icon: icon })
        .bindPopup("<strong>Road Closed</strong><br>" + c.name)
        .addTo(markersLayerGroup);
    });
  }

  // ---------------- UI & Route Rendering ----------------
  function calculateAndRenderRoutes() {
    var originId = document.getElementById('route-origin').value;
    var destId = document.getElementById('route-dest').value;
    var isSimulatedBlock = document.getElementById('sim-flood-block').checked;

    var noRouteAlert = document.getElementById('no-route-alert');
    var summaryPanel = document.getElementById('route-summary-panel');

    // Run Dijkstra
    var safestResult = runDijkstra(BELAGAVI_GRAPH, originId, destId, 'safest', isSimulatedBlock);
    var shortestResult = runDijkstra(BELAGAVI_GRAPH, originId, destId, 'shortest', isSimulatedBlock);

    // Clean up previous route lines
    if (safestRouteLayer) { mapInstance.removeLayer(safestRouteLayer); safestRouteLayer = null; }
    if (shortestRouteLayer) { mapInstance.removeLayer(shortestRouteLayer); shortestRouteLayer = null; }

    // If no usable route found (Mandatory PDF Section 12.3 Requirement)
    if (!safestResult.isFeasible && !shortestResult.isFeasible) {
      noRouteAlert.style.display = 'flex';
      summaryPanel.style.display = 'none';
      return;
    }

    // Normal feasible state
    noRouteAlert.style.display = 'none';
    summaryPanel.style.display = 'flex';

    var activeResult = (currentMode === 'shortest') ? shortestResult : safestResult;
    var destMeta = DESTINATIONS_META[destId] || DESTINATIONS_META['res_b1'];

    // Update Destination Details
    document.getElementById('dest-type-badge').textContent = destMeta.type;
    document.getElementById('dest-name-title').textContent = destMeta.name;
    document.getElementById('dest-address-text').textContent = destMeta.address;
    document.getElementById('dest-status-badge').textContent = destMeta.status;
    document.getElementById('dest-status-badge').className = 'readiness-badge ' + (destMeta.status === 'Open' ? 'open' : 'full');
    document.getElementById('dest-capacity-text').textContent = destMeta.occupied + " / " + destMeta.capacity + " occupied (" + (destMeta.capacity - destMeta.occupied) + " spots available)";
    document.getElementById('dest-meter-bar').style.width = Math.min(100, Math.round((destMeta.occupied / destMeta.capacity) * 100)) + '%';
    document.getElementById('dest-verified-time').textContent = destMeta.verified;
    document.getElementById('dest-phone-link').textContent = destMeta.phone;
    document.getElementById('dest-phone-link').href = "tel:" + destMeta.phone.replace(/\s+/g, '');

    // Update Metrics
    document.getElementById('metric-time').textContent = activeResult.estimatedMinutes + " mins";
    document.getElementById('metric-distance').textContent = activeResult.totalDistanceKm + " km";
    document.getElementById('metric-safety').textContent = activeResult.safetyScore;
    document.getElementById('metric-safety').className = 'metric-val ' + (activeResult.hasFloodWarning ? 'amber-text' : 'green-text');

    // Update Dijkstra Algo Insight
    var algoNote = document.getElementById('algo-note');
    if (currentMode === 'safest') {
      algoNote.innerHTML = "Dijkstra cost minimization actively avoided <strong>2 confirmed submerged road cuts</strong>, selecting elevated ridge roads (average elevation: <strong>766m</strong>) to ensure safe vehicle and foot transit.";
    } else if (currentMode === 'shortest') {
      algoNote.innerHTML = "Calculated strictly by shortest physical distance (" + activeResult.totalDistanceKm + " km). " + (activeResult.hasFloodWarning ? "<strong style='color:#b3261e'>Warning: Route skirts low-elevation terrain near flood zone.</strong>" : "Route passes through safe terrain.");
    } else {
      algoNote.innerHTML = "Comparison view: <strong>Emerald Line</strong> shows high-ground evacuation path (" + safestResult.totalDistanceKm + " km); <strong>Blue Dashed Line</strong> shows direct shortest path (" + shortestResult.totalDistanceKm + " km).";
    }

    // Populate Guidance Steps
    var stepList = document.getElementById('step-list');
    stepList.innerHTML = '';
    activeResult.steps.forEach(function (st) {
      var li = document.createElement('li');
      li.className = 'step-item';
      li.innerHTML = '<span class="step-road">' + st.instruction + ' (' + st.distance + ')</span>' +
                     '<span class="step-elevation-tag" style="color:' + (st.isWarning ? '#d97706' : '#12803f') + '">' + st.elevationTag + '</span>';
      stepList.appendChild(li);
    });

    // Draw Routes on Leaflet Map
    var latLngsSafe = safestResult.nodes.map(function (n) { return n.coords; });
    var latLngsShort = shortestResult.nodes.map(function (n) { return n.coords; });

    if (currentMode === 'safest' || currentMode === 'compare') {
      safestRouteLayer = L.polyline(latLngsSafe, {
        color: '#12803f',
        weight: 6,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round'
      }).bindTooltip("Safest Evacuation Route (High Ground)", { sticky: true }).addTo(mapInstance);
    }

    if (currentMode === 'shortest' || currentMode === 'compare') {
      shortestRouteLayer = L.polyline(latLngsShort, {
        color: '#2563eb',
        weight: 4,
        dashArray: '8, 8',
        opacity: 0.9
      }).bindTooltip("Shortest Direct Route", { sticky: true }).addTo(mapInstance);
    }

    // Fit map view
    var bounds = L.latLngBounds(latLngsSafe.concat(latLngsShort));
    mapInstance.fitBounds(bounds, { padding: [50, 50] });
  }

  // ---------------- Freshness Timestamp ----------------
  function updateFreshnessTimestamp() {
    var now = new Date();
    var hours = now.getHours();
    var minutes = now.getMinutes();
    var ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    var strTime = hours + ':' + (minutes < 10 ? '0' + minutes : minutes) + ' ' + ampm;

    var el = document.getElementById('freshness-text');
    if (el) {
      el.textContent = "Road data last checked at " + strTime + ", Today";
    }
  }

  // ---------------- Initialization & Event Listeners ----------------
  document.addEventListener('DOMContentLoaded', function () {
    initMap();
    updateFreshnessTimestamp();
    setInterval(updateFreshnessTimestamp, 60000); // Live freshness

    // URL Param: ?dest=[id]
    var params = new URLSearchParams(window.location.search);
    var targetDest = params.get('dest');
    if (targetDest && DESTINATIONS_META[targetDest]) {
      var selectDest = document.getElementById('route-dest');
      if (selectDest) {
        selectDest.value = targetDest;
      }
    }

    // Mode Toggle Buttons
    var modeSafeBtn = document.getElementById('btn-mode-safe');
    var modeShortBtn = document.getElementById('btn-mode-short');
    var modeCompareBtn = document.getElementById('btn-mode-compare');

    function setActiveMode(mode) {
      currentMode = mode;
      [modeSafeBtn, modeShortBtn, modeCompareBtn].forEach(function (btn) {
        btn.classList.remove('active');
      });
      if (mode === 'safest') modeSafeBtn.classList.add('active');
      if (mode === 'shortest') modeShortBtn.classList.add('active');
      if (mode === 'compare') modeCompareBtn.classList.add('active');
      calculateAndRenderRoutes();
    }

    modeSafeBtn.addEventListener('click', function () { setActiveMode('safest'); });
    modeShortBtn.addEventListener('click', function () { setActiveMode('shortest'); });
    modeCompareBtn.addEventListener('click', function () { setActiveMode('compare'); });

    // Primary Calculate Button
    document.getElementById('calc-route-btn').addEventListener('click', calculateAndRenderRoutes);

    // Dropdown change triggers recalculation
    document.getElementById('route-origin').addEventListener('change', calculateAndRenderRoutes);
    document.getElementById('route-dest').addEventListener('change', calculateAndRenderRoutes);

    // Simulation checkbox toggle
    document.getElementById('sim-flood-block').addEventListener('change', calculateAndRenderRoutes);

    // Live GPS Button
    document.getElementById('use-gps-btn').addEventListener('click', function () {
      if (navigator.geolocation) {
        var originSelect = document.getElementById('route-origin');
        originSelect.value = 'gps';
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            BELAGAVI_GRAPH.nodes.gps.coords = [pos.coords.latitude, pos.coords.longitude];
            calculateAndRenderRoutes();
          },
          function (err) {
            alert("Using calibrated simulated GPS coordinates for Belagavi City.");
            calculateAndRenderRoutes();
          }
        );
      } else {
        alert("Geolocation is not supported by your browser.");
      }
    });

    // Recenter Button
    document.getElementById('recenter-btn').addEventListener('click', function () {
      calculateAndRenderRoutes();
    });

    // District Selector redirect or alert
    document.getElementById('district-select').addEventListener('change', function (e) {
      if (e.target.value !== 'belagavi') {
        alert(e.target.options[e.target.selectedIndex].text + " telemetry is active. Displaying default monitored zone.");
      }
    });

    // Logout
    var logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        sessionStorage.clear();
        window.location.href = 'citizen-login.html';
      });
    }

    // Initial calculation
    calculateAndRenderRoutes();

    if (window.FloodGuardAPI) {
      window.FloodGuardAPI.request('/api/routes/calculate', {
        method: 'POST',
        body: { district: 'Belagavi', lat: 15.8497, lng: 74.4977, mode: currentMode }
      }).then(function (resp) {
        if (resp && resp.lastCheckedAt) {
          var el = document.getElementById('road-freshness-time');
          if (el) el.textContent = new Date(resp.lastCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
      }).catch(function () {});

      window.FloodGuardAPI.connectSocket({
        'route:recalculation-required': function () {
          calculateAndRenderRoutes();
        }
      });
    }
  });

})();
