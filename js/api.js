/**
 * Athar API Client — connects frontend to backend
 */
window.AtharAPI = (function () {
  "use strict";

  // Auto-detect: localhost dev → local API; production → Render
  const BASE_URL = (function () {
    if (window._ATHAR_API_URL__) return String(window._ATHAR_API_URL__).replace(/\/$/, "");
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return "http://localhost:3000/api";
    return "https://athar-api-l8fn.onrender.com/api";
  })();

  const ACCESS_KEY = "athar_access_token_v1";
  const REFRESH_KEY = "athar_refresh_token_v1";
  const REMEMBER_KEY = "athar_remember_v1";

  let accessToken = null;
  let refreshToken = null;
  let refreshInFlight = null;

  function loadTokens() {
    try {
      const remembered = localStorage.getItem(REMEMBER_KEY) === "1";
      if (remembered) {
        accessToken = localStorage.getItem(ACCESS_KEY);
        refreshToken = localStorage.getItem(REFRESH_KEY);
      } else {
        accessToken = sessionStorage.getItem(ACCESS_KEY);
        refreshToken = sessionStorage.getItem(REFRESH_KEY);
        // Do not silently adopt tokens persisted by an older build when the
        // user did not choose "remember me".
        localStorage.removeItem(ACCESS_KEY);
        localStorage.removeItem(REFRESH_KEY);
      }
    } catch { }
  }

  function saveTokens(at, rt, remember) {
    accessToken = at;
    refreshToken = rt;
    try {
      if (remember) {
        // Explicit "remember me" is the only case that may persist tokens
        // across browser restarts.
        localStorage.setItem(ACCESS_KEY, at);
        localStorage.setItem(REFRESH_KEY, rt);
        localStorage.setItem(REMEMBER_KEY, "1");
        sessionStorage.removeItem(ACCESS_KEY);
        sessionStorage.removeItem(REFRESH_KEY);
      } else {
        sessionStorage.setItem(ACCESS_KEY, at);
        sessionStorage.setItem(REFRESH_KEY, rt);
        localStorage.removeItem(ACCESS_KEY);
        localStorage.removeItem(REFRESH_KEY);
        localStorage.setItem(REMEMBER_KEY, "0");
      }
      broadcastTokens(at, rt);
    } catch { }
  }

  // Cross-tab coordination
  let authChannel = null;
  try { authChannel = new BroadcastChannel("athar-auth"); } catch { }
  function broadcastTokens(at, rt) {
    try { authChannel && authChannel.postMessage({ type: "tokens", accessToken: at, refreshToken: rt }); } catch { }
  }
  if (authChannel) {
    authChannel.onmessage = (ev) => {
      const m = ev && ev.data;
      if (!m || m.type !== "tokens") return;
      if (m.accessToken && m.accessToken !== accessToken) accessToken = m.accessToken;
      if (m.refreshToken && m.refreshToken !== refreshToken) refreshToken = m.refreshToken;
      try {
        if (m.accessToken) sessionStorage.setItem(ACCESS_KEY, m.accessToken);
        if (m.refreshToken) {
          const remembered = localStorage.getItem(REMEMBER_KEY) === "1";
          if (remembered) localStorage.setItem(REFRESH_KEY, m.refreshToken);
          else sessionStorage.setItem(REFRESH_KEY, m.refreshToken);
        }
      } catch { }
    };
  }

  function clearTokens() {
    accessToken = null;
    refreshToken = null;
    try {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
      localStorage.removeItem(REMEMBER_KEY);
      sessionStorage.removeItem(ACCESS_KEY);
      sessionStorage.removeItem(REFRESH_KEY);
    } catch { }
  }

  class ApiError extends Error {
    constructor(status, code, message, details) {
      super(message || "Request failed");
      this.status = status;
      this.code = code;
      this.details = details;
    }
    isAuth() { return this.status === 401; }
    isValidation() { return this.status === 422; }
    isForbidden() { return this.status === 403; }
  }

  async function rawFetch(path, options = {}, opts = {}) {
    const { skipAuth = false, retry = true } = opts;
    const headers = new Headers(options.headers || {});
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    if (options.body && !(options.body instanceof FormData)) {
      if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    }
    if (!skipAuth && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

    let response;
    try {
      response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
    } catch {
      try { window.dispatchEvent(new CustomEvent("athar:server-waking", { detail: { path } })); } catch { }
      throw new ApiError(0, "SERVER_WAKING", "Server is waking up — please try again in a few seconds.");
    }

    if (response.status === 401 && retry && !skipAuth && refreshToken) {
      try {
        await ensureFreshToken();
      } catch {
        clearTokens();
        throw new ApiError(401, "SESSION_EXPIRED", "Session expired");
      }
      return rawFetch(path, options, { ...opts, retry: false });
    }

    if (response.status === 204) return null;

    const ct = response.headers.get("content-type") || "";
    let body = null;
    if (ct.includes("application/json")) body = await response.json().catch(() => null);
    else if (ct.includes("text/csv")) body = await response.text();
    else if (ct.includes("application/pdf")) body = await response.blob();
    else body = await response.text().catch(() => null);

    if (!response.ok) {
      const err = (body && body.error) || {};
      throw new ApiError(
        response.status,
        err.code || `HTTP_${response.status}`,
        err.message || "Request failed",
        err.details,
      );
    }
    return body;
  }

  async function ensureFreshToken() {
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = (async () => {
      const doRefresh = async () => {
        // Another tab may have already rotated the token; adopt it.
        try {
          const sharedRt = localStorage.getItem(REFRESH_KEY);
          const sharedAt = localStorage.getItem(ACCESS_KEY);
          if (sharedRt && sharedRt !== refreshToken && sharedAt) {
            accessToken = sharedAt;
            refreshToken = sharedRt;
            try { sessionStorage.setItem(ACCESS_KEY, sharedAt); } catch { }
            return { accessToken: sharedAt, refreshToken: sharedRt };
          }
        } catch { }
        if (!refreshToken) throw new ApiError(401, "NO_REFRESH", "No refresh token");
        const res = await fetch(`${BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) throw new ApiError(res.status, "REFRESH_FAILED", "Refresh failed");
        const data = await res.json();
        const remembered = localStorage.getItem(REMEMBER_KEY) === "1";
        saveTokens(data.accessToken, data.refreshToken, remembered);
        return data;
      };
      if (navigator.locks && navigator.locks.request) {
        return navigator.locks.request("athar-refresh", { mode: "exclusive" }, doRefresh);
      }
      return doRefresh();
    })();
    try { return await refreshInFlight; } finally { refreshInFlight = null; }
  }

  function qs(params) {
    if (!params) return "";
    const parts = [];
    for (const [k, v] of Object.entries(params)) {
      if (v === null || v === undefined || v === "") continue;
      parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    }
    return parts.length ? `?${parts.join("&")}` : "";
  }

  const get = (p, o) => rawFetch(p, { method: "GET" }, o);
  const post = (p, b, o) => rawFetch(p, { method: "POST", body: b ? JSON.stringify(b) : undefined }, o);
  const put = (p, b, o) => rawFetch(p, { method: "PUT", body: b ? JSON.stringify(b) : undefined }, o);
  const patch = (p, b, o) => rawFetch(p, { method: "PATCH", body: b ? JSON.stringify(b) : undefined }, o);
  const del = (p, o) => rawFetch(p, { method: "DELETE" }, o);

  loadTokens();

  return {
    loadTokens,
    hasSession: () => !!refreshToken,
    clearTokens,
    getAccessToken: () => accessToken,
    getBaseUrl: () => BASE_URL,

    auth: {
      async login(email, password, remember) {
        const data = await post("/auth/login", { email, password }, { skipAuth: true });
        saveTokens(data.accessToken, data.refreshToken, !!remember);
        return data;
      },
      async logout() {
        try {
          if (refreshToken) await post("/auth/logout", { refreshToken });
        } catch { }
        clearTokens();
      },
      async me() {
        const data = await get("/auth/me");
        return data.user;
      },
      async changePassword(currentPassword, newPassword) {
        return post("/auth/change-password", { currentPassword, newPassword });
      },
    },

    portal: {
      me: () => get("/portal/me"),
      updateMe: (payload) => patch("/portal/me", payload),
      checkInAttendance: (token) => post("/portal/attendance/check-in", { token }),
      rsvp: (meetingId, response, reason) => post(`/portal/meetings/${meetingId}/rsvp`, { response, reason }),
    },

    volunteers: {
      list: (params) => get(`/volunteers${qs(params)}`),
      get: async (id) => (await get(`/volunteers/${id}`)).volunteer,
      create: async (p) => (await post("/volunteers", p)).volunteer,
      update: async (id, p) => (await patch(`/volunteers/${id}`, p)).volunteer,
      archive: async (id) => (await del(`/volunteers/${id}`)).volunteer,
      restore: async (id) => (await post(`/volunteers/${id}/restore`)).volunteer,
      permanentDelete: async (id) => del(`/volunteers/${id}/permanent`),
      transfer: async (id, toCommitteeId, reason) =>
        (await post(`/volunteers/${id}/transfer`, { toCommitteeId, reason })).volunteer,
      importRows: (rows) => post("/volunteers/import", { rows }),
      bulkTransfer: (volunteerIds, toCommitteeId, reason) =>
        post("/volunteers/bulk-transfer", { volunteerIds, toCommitteeId, reason }),
      activity: () => get("/volunteers/activity"),
    },

    committees: {
      list: (params) => get(`/committees${qs(params)}`),
      get: async (id) => (await get(`/committees/${id}`)).committee,
      create: async (p) => (await post("/committees", p)).committee,
      update: async (id, p) => (await patch(`/committees/${id}`, p)).committee,
      archive: async (id) => (await del(`/committees/${id}`)).committee,
      restore: async (id) => (await post(`/committees/${id}/restore`)).committee,
    },

    users: {
      list: () => get("/users"),
      create: (p) => post("/users", p),
      delete: (id) => del(`/users/${id}`),
      resetPassword: (id, newPassword) => post(`/users/${id}/reset-password`, { newPassword }),
      provisionVolunteerAccounts: () => post("/users/provision-volunteer-accounts"),
    },

    meetings: {
      list: (params) => get(`/meetings${qs(params)}`),
      get: async (id) => (await get(`/meetings/${id}`)).meeting,
      create: async (p) => (await post("/meetings", p)).meeting,
      update: async (id, p) => (await patch(`/meetings/${id}`, p)).meeting,
      delete: (id) => del(`/meetings/${id}`),
      // The roster only lists team members (active volunteers). Applicants,
      // archived, suspended or withdrawn people are dropped, except where an
      // attendance was really recorded for them (history stays intact).
      getRoster: async (id) => {
        const res = await get(`/meetings/${id}/roster`);
        const store = window.AtharStore;
        if (!res || !Array.isArray(res.roster) || !store || !store.getState) return res;
        const byId = new Map((store.getState().volunteers || []).map((v) => [String(v.id), v]));
        res.roster = res.roster.filter((r) => {
          const v = byId.get(String(r.volunteerId || r.volunteer_id || (r.volunteer && r.volunteer.id)));
          // Not in this user's list: a gender-scoped committee lead never sees
          // the other side; everyone else keeps the row as the server sent it.
          if (!v) return !(store.isScopedLeader && store.isScopedLeader());
          if (store.isMember(v)) return true;
          return !!r.saved && ["present", "late", "excused"].includes(r.status);
        });
        return res;
      },
      getAttendanceQr: (id) => get(`/meetings/${id}/attendance-qr`),
      rsvps: (id) => get(`/meetings/${id}/rsvps`),
      rsvp: (id, response) => post(`/portal/meetings/${id}/rsvp`, { response }),
      saveRoster: (id, records, markCompleted = true) =>
        post(`/meetings/${id}/roster`, { records, markMeetingCompleted: markCompleted }),
      autoHours: (id, autoApprove = false) =>
        post(`/meetings/${id}/auto-hours`, { autoApprove }),
    },

    hours: {
      list: (params) => get(`/volunteer-hours${qs(params)}`),
      get: async (id) => (await get(`/volunteer-hours/${id}`)).entry,
      create: async (p) => (await post("/volunteer-hours", p)).entry,
      update: async (id, p) => (await patch(`/volunteer-hours/${id}`, p)).entry,
      delete: (id) => del(`/volunteer-hours/${id}`),
      approve: async (id) => (await post(`/volunteer-hours/${id}/approve`)).entry,
      reject: async (id, reason) => (await post(`/volunteer-hours/${id}/reject`, { reason })).entry,
      bulkApprove: () => post("/volunteer-hours/bulk-approve"),
    },
    criteria: {
      list: async () => (await get("/evaluations/criteria")).items,
      create: async (p) => (await post("/evaluations/criteria", p)).criterion,
      update: async (id, p) => (await patch(`/evaluations/criteria/${id}`, p)).criterion,
      delete: (id) => del(`/evaluations/criteria/${id}`),
    },

    evaluations: {
      list: (params) => get(`/evaluations${qs(params)}`),
      get: async (id) => (await get(`/evaluations/${id}`)).evaluation,
      create: async (p) => (await post("/evaluations", p)).evaluation,
      update: async (id, p) => (await patch(`/evaluations/${id}`, p)).evaluation,
      delete: (id) => del(`/evaluations/${id}`),
    },

    certificates: {
      list: (params) => get(`/certificates${qs(params)}`),
      get: async (id) => (await get(`/certificates/${id}`)).certificate,
      create: async (p) => (await post("/certificates", p)).certificate,
      approve: async (id) => (await post(`/certificates/${id}/approve`)).certificate,
      revoke: async (id, reason) => (await post(`/certificates/${id}/revoke`, { reason })).certificate,
      reinstate: async (id) => (await post(`/certificates/${id}/reinstate`)).certificate,
      delete: (id) => del(`/certificates/${id}`),
      verify: async (certificateNo) => (await get(`/certificates/verify/${encodeURIComponent(certificateNo)}`, { skipAuth: true })).certificate,
      downloadPdfBlob: (id) => rawFetch(`/certificates/${id}/pdf`, { method: "GET" }),
      async openPdfInNewTab(id) {
        const blob = await this.downloadPdfBlob(id);
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      },
    },

    verify: {
      check: (certificateNo) =>
        rawFetch(`/certificates/verify/${encodeURIComponent(certificateNo)}`, { method: "GET" }, { skipAuth: true }),
    },

    // =========================================================
    // Public endpoints — no authentication (application form)
    // =========================================================
    // Ideas & suggestions box (volunteers, leads → admins)
    suggestions: {
      mine: () => get("/suggestions/mine"),
      create: async (p) => (await post("/suggestions", p)).suggestion,
      list: (params) => get(`/suggestions${qs(params)}`),
      update: async (id, p) => (await patch(`/suggestions/${id}`, p)).suggestion,
    },

    public: {
      committees: () => get("/public/committees", { skipAuth: true }),
      stats: () => get("/public/stats", { skipAuth: true }),
      apply: (data) => post("/public/applications", data, { skipAuth: true }),
    },

    // =========================================================
    // Settings — Super Admin only for writes
    // =========================================================
    settings: {
      list: async () => (await get("/settings")).items,
      get: async (key) => (await get(`/settings/${encodeURIComponent(key)}`)).setting,
      set: async (key, value) =>
        (await put(`/settings/${encodeURIComponent(key)}`, { value })).setting,
      bulkUpdate: async (settingsObj) =>
        (await patch("/settings", { settings: settingsObj })).items,
    },

    // =========================================================
    // Audit Logs — read-only
    // =========================================================
    audit: {
      list: (params) => get(`/audit-logs${qs(params)}`),
      get: async (id) => (await get(`/audit-logs/${id}`)).log,
      stats: () => get("/audit-logs/stats"),
    },

    health: {
      check: () => rawFetch("/health", { method: "GET" }, { skipAuth: true }),
      ready: () => rawFetch("/health/ready", { method: "GET" }, { skipAuth: true }),
    },

    _utils: { ApiError, ensureFreshToken },
  };
})();