// ========================================================
// FloodGuard - Shared Frontend API Client
// Connects Citizen & EOC Portals to the unified Express/MongoDB backend
// ========================================================

(function (global) {
  'use strict';

  const TOKEN_KEY = 'fg_auth_token';
  const USER_KEY = 'fg_auth_user';

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setSession(token, user, persist = true) {
    try {
      const store = persist ? localStorage : sessionStorage;
      if (token) store.setItem(TOKEN_KEY, token);
      if (user) store.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) {}
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    } catch (e) {}
  }

  async function apiRequest(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    const token = getToken();
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const fetchOpts = Object.assign({}, options, { headers });
    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      fetchOpts.body = JSON.stringify(options.body);
    }

    const res = await fetch(path, fetchOpts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Request failed (${res.status})`);
    }
    return data;
  }

  function connectSocket(handlers = {}) {
    if (typeof global.io !== 'function') return null;
    const socket = global.io({ auth: { token: getToken() } });
    Object.keys(handlers).forEach((evt) => {
      if (typeof handlers[evt] === 'function') {
        socket.on(evt, handlers[evt]);
      }
    });
    return socket;
  }

  global.FloodGuardAPI = {
    getToken,
    setSession,
    clearSession,
    clearAuth: clearSession,
    request: apiRequest,
    connectSocket
  };
})(window);
