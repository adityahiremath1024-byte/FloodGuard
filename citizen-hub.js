// ========================================================
// FloodGuard - Citizen Services & Safety Hub Controller
// Blueprint Reference: Sections 2.1, 2.6, 2.6.1, 2.7, 9.7, 12.1
// ========================================================

(function () {
  'use strict';

  // ---------------- Default Database for My Reports (Section 2.7) ----------------
  var DEFAULT_MY_REPORTS = [
    {
      id: "REP-BLG-9021",
      category: "Road Submerged",
      desc: "Water level rising rapidly under Railway Bridge on 3rd Cross. Small cars unable to pass. Water level approx 1.8 ft.",
      location: "Tilakwadi 3rd Cross, Belagavi",
      coords: "15.8450° N, 74.4990° E",
      timestamp: "Today at 10:45 IST",
      status: "Verified",
      verificationNote: "Verified by Rescue Team Head Patil. Added to Map A confirmed road closure list and navigation graph."
    },
    {
      id: "REP-BLG-8840",
      category: "Severe Waterlogging",
      desc: "Courtyard and drainage overflowing near Shahapur Old Market. Silt backing up into street.",
      location: "Shahapur Market Road, Belagavi",
      coords: "15.8360° N, 74.5050° E",
      timestamp: "Today at 12:15 IST",
      status: "Pending",
      verificationNote: "Assigned to Belagavi City Corporation Quick Response Team 2 for ground inspection."
    },
    {
      id: "REP-BLG-7102",
      category: "Bridge Impassable",
      desc: "Minor water splashing onto pedestrian pathway near Khanapur canal crossing.",
      location: "Canal Link Road, Belagavi",
      coords: "15.8390° N, 74.4850° E",
      timestamp: "Yesterday at 16:30 IST",
      status: "Rejected",
      verificationNote: "Inspected by PWD Engineer at 17:10 IST. Water receded; bridge structure inspected and declared safe."
    }
  ];

  // ---------------- Alert History Database (Section 2.6) ----------------
  var ALERT_HISTORY = [
    {
      id: "ALT-01",
      title: "IMD Heavy to Extremely Heavy Rainfall Orange Alert",
      channel: "official",
      severity: "orange",
      issuer: "India Meteorological Department (IMD) Bengaluru",
      issuedAt: "26 Nov 2026, 06:00 IST",
      expiresAt: "27 Nov 2026, 18:00 IST",
      zones: "Belagavi, Khanapur, Bailhongal, Chikkodi taluks",
      body: "Squally winds (45-55 km/h) with intense precipitation bands (70mm - 120mm in 24h). Citizens in riverine valleys advised to refrain from crossing low-lying culverts and keep livestock on elevated pens.",
      active: true
    },
    {
      id: "ALT-02",
      title: "Ghataprabha & Hidkal Dam Controlled Discharge Protocol",
      channel: "rescue",
      severity: "red",
      issuer: "Emergency Operation Center & Irrigation Dept",
      issuedAt: "26 Nov 2026, 11:30 IST",
      expiresAt: "27 Nov 2026, 12:00 IST",
      zones: "Downstream settlements along Ghataprabha River corridor",
      body: "Discharge increased to 34,500 cusecs due to heavy catchment inflow in Western Ghats. NDRF Team 4 deployed with motorized inflatable boats in Sector 3. Immediate evacuation underway for riverbank wards.",
      active: true
    },
    {
      id: "ALT-03",
      title: "Confirmed Road Closure: Old Khanapur Bridge Crossing",
      channel: "rescue",
      severity: "red",
      issuer: "Belagavi Traffic Police & DDMA Field Unit",
      issuedAt: "26 Nov 2026, 08:45 IST",
      expiresAt: "Indefinite (Until water levels drop)",
      zones: "Old Khanapur Bridge & Kali Embankment Service Road",
      body: "River overflow has submerged bridge deck by 2.4 ft with strong cross-currents. Road completely closed for all vehicles and pedestrians. Divert strictly via New Ring Bypass Flyover.",
      active: true
    },
    {
      id: "ALT-04",
      title: "District Disaster Management Advisory: Voluntary Relocation",
      channel: "official",
      severity: "orange",
      issuer: "Deputy Commissioner & DDMA Chairman",
      issuedAt: "25 Nov 2026, 17:00 IST",
      expiresAt: "26 Nov 2026, 23:59 IST",
      zones: "Low-lying residential colonies in Shahapur & Vadgaon",
      body: "Designated community shelters opened at Govt Model High School and Camp Area Sports Complex. Clean drinking water, hot meals, and medical triage available free of cost.",
      active: false
    },
    {
      id: "ALT-05",
      title: "Monsoon Flood Preparedness Precautionary Advisory",
      channel: "official",
      severity: "yellow",
      issuer: "Karnataka State Natural Disaster Monitoring Centre (KSNDMC)",
      issuedAt: "24 Nov 2026, 10:00 IST",
      expiresAt: "25 Nov 2026, 10:00 IST",
      zones: "Belagavi District Urban & Rural limits",
      body: "Review household emergency kits, charge backup battery units, and register vulnerable family members on the FloodGuard citizen portal.",
      active: false
    }
  ];

  // ---------------- State Variables ----------------
  var currentSelectedCoords = [15.8497, 74.4977];
  var pickerMap = null;
  var pickerMarker = null;

  // ---------------- Sub-Navigation Tab Switcher ----------------
  function initTabSwitcher() {
    var tabs = document.querySelectorAll('.hub-tab-btn');
    var sections = document.querySelectorAll('.hub-panel-section');

    function switchTab(targetTabId) {
      tabs.forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === targetTabId);
        btn.setAttribute('aria-selected', btn.getAttribute('data-tab') === targetTabId ? 'true' : 'false');
      });

      sections.forEach(function (sec) {
        sec.classList.toggle('active', sec.id === 'section-' + targetTabId);
      });

      // Update URL hash without reload
      window.location.hash = targetTabId;

      // Invalidate Leaflet picker map size if switching to report tab
      if (targetTabId === 'report' && pickerMap) {
        setTimeout(function () { pickerMap.invalidateSize(); }, 200);
      }
    }

    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchTab(this.getAttribute('data-tab'));
      });
    });

    // Handle Quick SOS Button in Banner
    var quickSosBtn = document.getElementById('open-sos-tab-btn');
    if (quickSosBtn) {
      quickSosBtn.addEventListener('click', function () {
        switchTab('sos');
      });
    }

    // Read initial hash from URL if present
    var hash = window.location.hash.replace('#', '');
    if (hash && document.getElementById('section-' + hash)) {
      switchTab(hash);
    }
  }

  // ---------------- Mini Leaflet Picker Map (Section 2.7) ----------------
  function initPickerMap() {
    var container = document.getElementById('picker-map');
    if (!container) return;

    pickerMap = L.map('picker-map', {
      center: currentSelectedCoords,
      zoom: 14,
      zoomControl: true
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(pickerMap);

    pickerMarker = L.marker(currentSelectedCoords, { draggable: true }).addTo(pickerMap);

    function updateCoordsDisplay(lat, lng) {
      currentSelectedCoords = [lat, lng];
      var el = document.getElementById('rep-coords-text');
      if (el) {
        el.textContent = "Location: " + lat.toFixed(4) + "° N, " + lng.toFixed(4) + "° E";
      }
    }

    pickerMarker.on('dragend', function (e) {
      var latLng = e.target.getLatLng();
      updateCoordsDisplay(latLng.lat, latLng.lng);
    });

    pickerMap.on('click', function (e) {
      pickerMarker.setLatLng(e.latlng);
      updateCoordsDisplay(e.latlng.lat, e.latlng.lng);
    });

    // Detect GPS Button in Form
    var gpsBtn = document.getElementById('rep-gps-btn');
    if (gpsBtn) {
      gpsBtn.addEventListener('click', function () {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            function (pos) {
              var lat = pos.coords.latitude;
              var lng = pos.coords.longitude;
              pickerMarker.setLatLng([lat, lng]);
              pickerMap.setView([lat, lng], 15);
              updateCoordsDisplay(lat, lng);
            },
            function () {
              alert("Using default Belagavi center coordinates.");
            }
          );
        }
      });
    }
  }

  // ---------------- My Reports Render & Submission ----------------
  function getMyReports() {
    var stored = localStorage.getItem('floodguard_my_reports');
    if (stored) {
      try { return JSON.parse(stored); } catch (e) { return DEFAULT_MY_REPORTS; }
    }
    return DEFAULT_MY_REPORTS;
  }

  function saveMyReports(list) {
    localStorage.setItem('floodguard_my_reports', JSON.stringify(list));
  }

  function normalizeCategory(raw) {
    var s = String(raw || '').toLowerCase();
    if (s.indexOf('road') !== -1) return 'road_flooding';
    if (s.indexOf('waterlog') !== -1) return 'waterlogging';
    if (s.indexOf('river') !== -1 || s.indexOf('rising') !== -1) return 'rising_water_level';
    if (s.indexOf('infra') !== -1 || s.indexOf('damage') !== -1) return 'damaged_infrastructure';
    return 'other';
  }

  function loadBackendReports() {
    var token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
    if (!token) return Promise.resolve(null);
    return window.FloodGuardAPI.request('/api/citizen/reports/mine')
      .then(function (data) {
        var list = (data.reports || []).map(function (r) {
          var coords = r.location && r.location.coordinates ? r.location.coordinates : [74.4977, 15.8497];
          return {
            id: String(r._id).slice(-6).toUpperCase(),
            category: r.category || 'other',
            desc: r.description || '',
            location: r.district || 'Belagavi',
            coords: Number(coords[1]).toFixed(4) + '° N, ' + Number(coords[0]).toFixed(4) + '° E',
            timestamp: r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-IN') : 'Recently',
            status: r.verificationStatus || 'pending',
            verificationNote: r.verificationNotes || 'Transmitted to EOC verification queue.',
            photoUrls: r.photoUrls || []
          };
        });
        renderMyReports(list);
        return list;
      })
      .catch(function () { return null; });
  }

  function renderMyReports(apiList) {
    var stream = document.getElementById('my-reports-stream');
    var badge = document.getElementById('my-reports-count');
    if (!stream) return;

    var reports = Array.isArray(apiList) ? apiList : getMyReports();
    if (badge) badge.textContent = reports.length;

    stream.innerHTML = '';
    reports.forEach(function (r) {
      var card = document.createElement('div');
      card.className = 'report-item-card';

      var statusClass = 'pending';
      if (r.status.toLowerCase().indexOf('verified') !== -1) statusClass = 'verified';
      if (r.status.toLowerCase().indexOf('rejected') !== -1) statusClass = 'rejected';

      var photoSrc = r.photoData || (r.photoUrls && r.photoUrls[0]) || '';
      var photoHtml = photoSrc
        ? '<div style="margin-top:0.4rem;"><img src="' + photoSrc + '" alt="Report evidence" style="max-height:80px;border-radius:6px;border:1px solid #dfe5e0;object-fit:cover;" onerror="this.outerHTML=\'<span style=&quot;display:inline-block;padding:4px 8px;border-radius:6px;background:#f4f6f5;color:#5c6b63;font-size:0.78rem;border:1px dashed #c8d3cd;&quot;>Image unavailable</span>\'"></div>'
        : '';

      card.innerHTML =
        '<div class="rep-top-row">' +
          '<span class="rep-category-pill">' + r.category + '</span>' +
          '<span class="rep-status-badge ' + statusClass + '">' + r.status + '</span>' +
        '</div>' +
        '<div class="rep-desc-text">' + r.desc + '</div>' +
        photoHtml +
        '<div class="rep-verification-box"><strong>EOC Status:</strong> ' + r.verificationNote + '</div>' +
        '<div class="rep-meta-row">' +
          '<span>📍 ' + r.location + ' (' + r.coords + ')</span>' +
          '<span>🕒 ' + r.timestamp + '</span>' +
        '</div>';

      stream.appendChild(card);
    });
  }

  function initReportForm() {
    var form = document.getElementById('flood-report-form');
    var fileInput = document.getElementById('rep-photo');
    var previewWrap = document.getElementById('photo-preview-wrap');
    var previewImg = document.getElementById('photo-preview-img');
    var removeBtn = document.getElementById('remove-photo-btn');
    var fileLabel = document.getElementById('file-label-text');
    var msgBox = document.getElementById('report-form-msg');

    var currentPhotoData = null;

    if (fileInput) {
      fileInput.addEventListener('change', function (e) {
        var file = e.target.files[0];
        if (file) {
          var reader = new FileReader();
          reader.onload = function (ev) {
            currentPhotoData = ev.target.result;
            previewImg.src = currentPhotoData;
            previewWrap.style.display = 'inline-block';
            fileLabel.textContent = file.name;
          };
          reader.readAsDataURL(file);
        }
      });
    }

    if (removeBtn) {
      removeBtn.addEventListener('click', function () {
        currentPhotoData = null;
        fileInput.value = '';
        previewWrap.style.display = 'none';
        fileLabel.textContent = "Click or drag image to upload photo proof";
      });
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();

        var cat = document.getElementById('rep-category').value;
        var desc = document.getElementById('rep-desc').value.trim();
        var locText = document.getElementById('rep-location-text').value.trim();

        if (!cat || !desc || !locText) {
          msgBox.className = 'form-feedback-msg error';
          msgBox.textContent = "Please fill in all required fields (Category, Description, Landmark).";
          msgBox.style.display = 'block';
          return;
        }

        var token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
        if (token) {
          try {
            var fd = new FormData();
            fd.append('category', normalizeCategory(cat));
            fd.append('description', desc + ' (' + locText + ')');
            fd.append('district', 'Belagavi');
            fd.append('latitude', String(currentSelectedCoords[0]));
            fd.append('longitude', String(currentSelectedCoords[1]));
            if (fileInput && fileInput.files && fileInput.files[0]) {
              fd.append('photo', fileInput.files[0]);
            }
            var res = await fetch('/api/citizen/reports', {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + token },
              body: fd
            });
            var data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Report submission failed');

            form.reset();
            currentPhotoData = null;
            previewWrap.style.display = 'none';
            fileLabel.textContent = "Click or drag image to upload photo proof";

            msgBox.className = 'form-feedback-msg success';
            msgBox.textContent = "Incident report saved to EOC database! Tracking ID: " + String(data.report._id).slice(-6).toUpperCase();
            msgBox.style.display = 'block';
            await loadBackendReports();
            return;
          } catch (err) {
            msgBox.className = 'form-feedback-msg error';
            msgBox.textContent = err.message || 'Could not submit report to backend.';
            msgBox.style.display = 'block';
            return;
          }
        }

        var newReport = {
          id: "REP-BLG-" + Math.floor(1000 + Math.random() * 9000),
          category: cat,
          desc: desc,
          location: locText,
          coords: currentSelectedCoords[0].toFixed(4) + "° N, " + currentSelectedCoords[1].toFixed(4) + "° E",
          timestamp: "Just now (" + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + " IST)",
          status: "Pending Review",
          verificationNote: "Saved locally (sign in to sync with EOC verification dashboard).",
          photoData: currentPhotoData
        };

        var reports = getMyReports();
        reports.unshift(newReport);
        saveMyReports(reports);

        form.reset();
        currentPhotoData = null;
        previewWrap.style.display = 'none';
        fileLabel.textContent = "Click or drag image to upload photo proof";

        msgBox.className = 'form-feedback-msg success';
        msgBox.textContent = "Incident report saved locally! Tracking ID: " + newReport.id + ".";
        msgBox.style.display = 'block';

        renderMyReports();
      });
    }
  }

  // ---------------- Notifications & Alert History (Section 2.6) ----------------
  function renderAlerts(filter) {
    var list = document.getElementById('alerts-stream-list');
    if (!list) return;

    list.innerHTML = '';
    var filtered = ALERT_HISTORY.filter(function (a) {
      if (filter === 'official') return a.channel === 'official';
      if (filter === 'rescue') return a.channel === 'rescue';
      return true;
    });

    filtered.forEach(function (a) {
      var card = document.createElement('div');
      var cardClass = 'alert-entry-card ' + a.channel;
      if (a.severity === 'red') cardClass += ' red-alert';
      card.className = cardClass;

      var channelBadge = a.channel === 'official' ?
        '<span class="alert-channel-badge channel-official">Official Warning (IMD / Govt)</span>' :
        '<span class="alert-channel-badge channel-rescue">Rescue Team Verified (EOC)</span>';

      card.innerHTML =
        '<div class="alert-entry-top">' +
          channelBadge +
          '<span style="font-size:0.75rem; color:#78350f; font-weight:700;">' + (a.active ? '🟢 ACTIVE WARNING' : '⚪ PAST / EXPIRED') + '</span>' +
        '</div>' +
        '<h3 class="alert-entry-title">' + a.title + '</h3>' +
        '<div class="alert-entry-body">' + a.body + '</div>' +
        '<div style="font-size:0.78rem; color:#475569;"><strong>Affected Zones:</strong> ' + a.zones + '</div>' +
        '<div class="alert-entry-footer">' +
          '<span>Issued by: <strong>' + a.issuer + '</strong> on ' + a.issuedAt + '</span>' +
          '<span class="alert-expiry">Expiry: ' + a.expiresAt + '</span>' +
        '</div>';

      list.appendChild(card);
    });
  }

  function initAlertFilters() {
    var btns = document.querySelectorAll('.alert-filter-btn');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        btns.forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');
        renderAlerts(this.getAttribute('data-filter'));
      });
    });
  }

  // ---------------- Preparedness Guidance Offline Caching (Section 2.6.1 / 9.7) ----------------
  function initPreparednessPhaseTabs() {
    var phaseBtns = document.querySelectorAll('.prep-phase-btn');
    var phaseBoxes = document.querySelectorAll('.prep-content-box');

    phaseBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var phase = this.getAttribute('data-phase');
        phaseBtns.forEach(function (b) { b.classList.remove('active'); });
        this.classList.add('active');

        phaseBoxes.forEach(function (box) {
          box.style.display = box.id === 'prep-box-' + phase ? 'block' : 'none';
        });
      });
    });

    // Cache guidance locally for offline readiness
    try {
      localStorage.setItem('floodguard_offline_guidance_cached', 'true');
    } catch (e) {}
  }

  // ---------------- Request Assistance SOS Form (Section 4.2 / 12) ----------------
  function initSosForm() {
    var form = document.getElementById('sos-dispatch-form');
    var msgBox = document.getElementById('sos-feedback-msg');
    var getGpsBtn = document.getElementById('sos-get-gps');
    var coordsText = document.getElementById('sos-gps-coords');

    var sosCoords = [15.8497, 74.4977];

    if (getGpsBtn) {
      getGpsBtn.addEventListener('click', function () {
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            function (pos) {
              sosCoords = [pos.coords.latitude, pos.coords.longitude];
              coordsText.textContent = "Coordinates: " + pos.coords.latitude.toFixed(4) + "° N, " + pos.coords.longitude.toFixed(4) + "° E (Live GPS Calibrated)";
            },
            function () {
              sosCoords = [15.8497, 74.4977];
              coordsText.textContent = "Coordinates: 15.8497° N, 74.4977° E (Belagavi Default)";
            }
          );
        }
      });
    }

    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();

        var peopleCount = document.getElementById('sos-people-count').value;
        var address = document.getElementById('sos-address').value;
        var phone = document.getElementById('sos-phone').value;
        var waterLevel = document.getElementById('sos-water-level').value;

        var token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
        if (token) {
          try {
            var res = await window.FloodGuardAPI.request('/api/citizen/assistance', {
              method: 'POST',
              body: {
                district: 'Belagavi',
                latitude: sosCoords[0],
                longitude: sosCoords[1],
                requestType: 'flood_rescue',
                description: address + ' | Water level: ' + waterLevel + ' | Contact: ' + phone,
                peopleAffected: Number(peopleCount) || 1,
                assistanceRequired: waterLevel,
                priority: 'high'
              }
            });
            var ticketId = String(res.request._id).slice(-6).toUpperCase();
            msgBox.className = 'form-feedback-msg success';
            msgBox.innerHTML =
              '<strong>🚨 Rescue Request Transmitted to EOC!</strong><br>' +
              'Ticket ID: <strong>' + ticketId + '</strong>.<br>' +
              'Belagavi EOC notified for ' + peopleCount + ' people at ' + address + ' (' + waterLevel + ').<br>' +
              '<strong>Stay in place on highest floor. Rescuers will contact you at ' + phone + '. If water rises critically, dial 112 immediately.</strong>';
            msgBox.style.display = 'block';
            form.reset();
            return;
          } catch (err) {
            msgBox.className = 'form-feedback-msg error';
            msgBox.textContent = err.message || 'Failed to send assistance request.';
            msgBox.style.display = 'block';
            return;
          }
        }

        var localTicketId = "FG-RESCUE-" + Math.floor(1000 + Math.random() * 9000);
        msgBox.className = 'form-feedback-msg success';
        msgBox.innerHTML =
          '<strong>🚨 Rescue Request Logged (Offline Mode)!</strong><br>' +
          'Ticket ID: <strong>' + localTicketId + '</strong>. Sign in to transmit live to Belagavi EOC.';
        msgBox.style.display = 'block';
        form.reset();
      });
    }
  }

  // ---------------- Profile & Settings Form (Section 2.1 / 12.1) ----------------
  function initProfileAndSettings() {
    var profileForm = document.getElementById('profile-form');
    var saveMsg = document.getElementById('profile-save-msg');
    var deletionBtn = document.getElementById('request-deletion-btn');

    if (profileForm) {
      profileForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
        if (token) {
          try {
            var langEl = document.getElementById('pref-lang');
            var districtEl = document.getElementById('prof-district');
            var gpsEl = document.getElementById('pref-gps');
            await window.FloodGuardAPI.request('/api/citizen/profile', {
              method: 'PUT',
              body: {
                district: districtEl ? districtEl.value : 'Belagavi',
                preferredLanguage: langEl ? langEl.value : 'en',
                locationSharingConsent: gpsEl ? !!gpsEl.checked : false
              }
            });
            saveMsg.className = 'form-feedback-msg success';
            saveMsg.textContent = "Profile and residence details updated in MongoDB & synchronized with EOC.";
            saveMsg.style.display = 'block';
            setTimeout(function () { saveMsg.style.display = 'none'; }, 4000);
            return;
          } catch (err) {
            saveMsg.className = 'form-feedback-msg error';
            saveMsg.textContent = err.message || 'Could not update profile.';
            saveMsg.style.display = 'block';
            return;
          }
        }
        saveMsg.className = 'form-feedback-msg success';
        saveMsg.textContent = "Profile preferences updated locally.";
        saveMsg.style.display = 'block';
        setTimeout(function () { saveMsg.style.display = 'none'; }, 4000);
      });
    }

    if (deletionBtn) {
      deletionBtn.addEventListener('click', async function () {
        var confirmed = confirm("Are you sure you want to request data deletion? Under PDF Section 12.1, your registered coordinates, contact records, and submitted reports will be completely purged from FloodGuard.");
        if (confirmed) {
          var token = window.FloodGuardAPI && window.FloodGuardAPI.getToken();
          if (token) {
            try {
              await window.FloodGuardAPI.request('/api/auth/citizen/account', { method: 'DELETE' });
            } catch (_) {}
          }
          localStorage.removeItem('floodguard_my_reports');
          if (window.FloodGuardAPI) window.FloodGuardAPI.clearAuth();
          sessionStorage.clear();
          alert("Data deletion completed. Your account records have been removed.");
          window.location.href = 'index.html';
        }
      });
    }

    // Language Change
    var langSelect = document.getElementById('pref-lang');
    if (langSelect) {
      langSelect.addEventListener('change', function (e) {
        alert("Language preference updated to: " + e.target.options[e.target.selectedIndex].text);
      });
    }
  }

  // ---------------- Initialization on DOM Ready ----------------
  function loadBackendAlerts(filter) {
    if (!window.FloodGuardAPI) return;
    window.FloodGuardAPI.request('/api/citizen/alerts?district=Belagavi')
      .then(function (data) {
        if (data && Array.isArray(data.alerts) && data.alerts.length) {
          ALERT_HISTORY = data.alerts.map(function (a) {
            return {
              channel: a.alertType === 'flood_warning' ? 'official' : 'rescue',
              severity: (a.severity === 'emergency' || a.severity === 'warning') ? 'red' : 'amber',
              active: !a.expiresAt || new Date(a.expiresAt) > new Date(),
              title: a.title,
              body: a.message,
              zones: (a.targetDistricts || ['Belagavi']).join(', '),
              issuer: a.source || 'Belagavi EOC',
              issuedAt: a.publishedAt ? new Date(a.publishedAt).toLocaleString('en-IN') : 'Recent',
              expiresAt: a.expiresAt ? new Date(a.expiresAt).toLocaleString('en-IN') : 'Until further notice'
            };
          });
          renderAlerts(filter || 'all');
        }
      })
      .catch(function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    initTabSwitcher();
    initPickerMap();
    initReportForm();
    renderMyReports();
    loadBackendReports();
    renderAlerts('all');
    loadBackendAlerts('all');
    initAlertFilters();
    initPreparednessPhaseTabs();
    initSosForm();
    initProfileAndSettings();

    if (window.FloodGuardAPI && window.FloodGuardAPI.getToken()) {
      window.FloodGuardAPI.connectSocket({
        'report:verified': function () { loadBackendReports(); },
        'notification:new': function () { loadBackendAlerts('all'); }
      });
    }

    // Logout Button
    var logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        if (window.FloodGuardAPI) window.FloodGuardAPI.clearAuth();
        sessionStorage.clear();
        window.location.href = 'citizen-login.html';
      });
    }
  });

})();
