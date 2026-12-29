// ========================================================
// FloodGuard - Page 5: Alerts, Data Sources & Audit History
// ========================================================

(function () {
  'use strict';

  let allLogs = [];

  function fmt(dt) {
    if (!dt) return 'No timestamp';
    const d = new Date(dt);
    return Number.isNaN(d.getTime()) ? 'No timestamp' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function switchTab(tabName) {
    document.querySelectorAll('.ops-tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tabName));
    document.querySelectorAll('.mgmt-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabName));
  }

  async function loadAlerts() {
    const list = document.getElementById('alerts-list');
    let alerts = [];
    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/alerts');
      alerts = res.alerts || [];
    } catch (e) {
      alerts = [
        {
          _id: 'demo-al-1',
          title: 'Ghataprabha Controlled Discharge — Relocate to High Ground',
          alertType: 'flood_warning',
          severity: 'emergency',
          targetDistricts: ['Belagavi'],
          publicationStatus: 'published',
          publishedAt: new Date(),
          expiresAt: new Date(Date.now() + 86400000),
          message: 'Discharge increased to 34,500 cusecs. Move to Govt Model High School Shelter.'
        }
      ];
    }

    list.innerHTML = '';
    alerts.forEach((al) => {
      const card = document.createElement('div');
      card.className = 'ops-item-card';
      card.innerHTML = `
        <div class="ops-item-top">
          <strong>${al.title}</strong>
          <span class="status-badge ${al.publicationStatus === 'published' ? 'resolved' : 'new'}">${al.severity.toUpperCase()} • ${al.publicationStatus}</span>
        </div>
        <div>${al.message}</div>
        <div style="color:#5c6b63;">Target: ${(al.targetDistricts || []).join(', ')} • Published: ${fmt(al.publishedAt)} • Expires: ${fmt(al.expiresAt)}</div>
        <div style="display:flex;gap:0.4rem;margin-top:0.25rem;">
          ${al.publicationStatus !== 'published' ? `<button type="button" class="table-btn primary" data-pub-alert="${al._id}">Publish</button>` : ''}
          ${al.publicationStatus === 'published' ? `<button type="button" class="table-btn secondary" data-withdraw-alert="${al._id}">Withdraw</button>` : ''}
        </div>
      `;
      list.appendChild(card);
    });
  }

  async function loadDataSources() {
    const grid = document.getElementById('sources-grid');
    let sources = [];
    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/data-status');
      sources = res.sources || [];
    } catch (e) {
      sources = [
        { id: 'sentinel1', name: 'Sentinel-1 SAR / Planet + GEE', state: 'Data received but not verified', observedAt: new Date(), processedAt: new Date() },
        { id: 'imd', name: 'IMD Weather & Rainfall', state: 'Data verified', observedAt: new Date(), processedAt: new Date() },
        { id: 'cwc', name: 'CWC River Gauges', state: 'Data verified', observedAt: new Date(), processedAt: new Date() }
      ];
    }

    grid.innerHTML = sources
      .map((s) => {
        const isWarn = /unavailable|outdated|not verified|No data/i.test(s.state);
        return `
          <div class="src-card">
            <strong>${s.name}</strong>
            <span class="status-badge ${isWarn ? 'dispatched' : 'resolved'}">${s.state}</span>
            <div>Observed: ${fmt(s.observedAt)}</div>
            <div>Processed: ${fmt(s.processedAt)}</div>
          </div>`;
      })
      .join('');
  }

  async function loadAuditLogs() {
    try {
      const res = await window.FloodGuardAPI.request('/api/eoc/auditlogs');
      allLogs = res.logs || [];
    } catch (e) {
      allLogs = [
        {
          _id: 'demo-log-1',
          actorId: { name: 'Head Rajesh Patil', role: 'eoc' },
          action: 'published_alert',
          collectionName: 'alerts',
          recordId: 'PUB-104',
          updatedValues: { title: 'Ghataprabha Discharge Alert' },
          timestamp: new Date()
        }
      ];
    }
    renderAuditLogs();
  }

  function renderAuditLogs() {
    const tbody = document.getElementById('audit-tbody');
    const q = (document.getElementById('audit-search').value || '').toLowerCase();
    tbody.innerHTML = '';

    const filtered = allLogs.filter((l) => {
      if (!q) return true;
      return (
        (l.actorId?.name || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.collectionName || '').toLowerCase().includes(q)
      );
    });

    filtered.forEach((l) => {
      const tr = document.createElement('tr');
      const details = JSON.stringify(l.updatedValues || l.previousValues || {});
      tr.innerHTML = `
        <td><code>${String(l._id).slice(-6)}</code></td>
        <td>${l.actorId?.name || 'Officer'} (${l.actorId?.role || 'eoc'})</td>
        <td><strong>${l.action}</strong></td>
        <td>${l.collectionName}</td>
        <td><code>${l.recordId ? String(l.recordId).slice(-6) : '—'}</code></td>
        <td style="max-width:260px;word-break:break-word;">${details}</td>
        <td>${fmt(l.timestamp)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setInterval(() => {
      const el = document.getElementById('telemetry-clock');
      if (el) el.textContent = 'LIVE • ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST';
    }, 1000);

    document.getElementById('al-expiry').value = new Date(Date.now() + 86400000).toISOString().slice(0, 16);

    document.querySelectorAll('.ops-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    await Promise.all([loadAlerts(), loadDataSources(), loadAuditLogs()]);

    document.getElementById('alert-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await window.FloodGuardAPI.request('/api/eoc/alerts', {
          method: 'POST',
          body: JSON.stringify({
            title: document.getElementById('al-title').value.trim(),
            alertType: document.getElementById('al-type').value,
            severity: document.getElementById('al-severity').value,
            targetDistricts: [document.getElementById('al-district').value],
            expiresAt: new Date(document.getElementById('al-expiry').value).toISOString(),
            message: document.getElementById('al-msg').value.trim()
          })
        });
        e.target.reset();
        await Promise.all([loadAlerts(), loadAuditLogs()]);
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById('alerts-list').addEventListener('click', async (e) => {
      const pubBtn = e.target.closest('[data-pub-alert]');
      const wBtn = e.target.closest('[data-withdraw-alert]');
      try {
        if (pubBtn) {
          await window.FloodGuardAPI.request(`/api/eoc/alerts/${pubBtn.getAttribute('data-pub-alert')}/publish`, { method: 'PATCH' });
          await Promise.all([loadAlerts(), loadAuditLogs()]);
        } else if (wBtn) {
          await window.FloodGuardAPI.request(`/api/eoc/alerts/${wBtn.getAttribute('data-withdraw-alert')}/withdraw`, { method: 'PATCH' });
          await Promise.all([loadAlerts(), loadAuditLogs()]);
        }
      } catch (err) {
        alert(err.message);
      }
    });

    document.getElementById('btn-refresh-sources').addEventListener('click', loadDataSources);
    document.getElementById('audit-search').addEventListener('input', renderAuditLogs);

    if (typeof window.io === 'function') {
      const socket = window.io({ auth: { token: window.FloodGuardAPI.getToken() } });
      socket.on('dashboard:refresh', () => {
        loadAlerts();
        loadDataSources();
        loadAuditLogs();
      });
    }
  });
})();
