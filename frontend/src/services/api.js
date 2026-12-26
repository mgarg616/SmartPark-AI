/**
 * SmartPark AI API Client Service
 * Communicates with FastAPI backend
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

async function handleResponse(response) {
  if (!response.ok) {
    let errorDetail = 'API request failed';
    try {
      const err = await response.json();
      errorDetail = err.detail || err.message || errorDetail;
    } catch {
      errorDetail = `${response.status} ${response.statusText}`;
    }
    throw new Error(errorDetail);
  }
  return response.json();
}

export const api = {
  async checkHealth() {
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      return await handleResponse(res);
    } catch (err) {
      console.warn('Backend offline or health check failed:', err);
      return { status: 'offline', version: '1.0.0', models_loaded: false };
    }
  },

  async getNearbyParking(latitude, longitude, radius = 3000, vehicleType = '4XL car') {
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      radius: radius.toString(),
      vehicle_type: vehicleType
    });
    const res = await fetch(`${API_BASE_URL}/discovery/nearby?${params.toString()}`);
    return await handleResponse(res);
  },

  async geocodePlace(query, signal) {
    const params = new URLSearchParams({ query });
    const res = await fetch(`${API_BASE_URL}/discovery/geocode?${params.toString()}`, { signal });
    return await handleResponse(res);
  },

  async login(username, password) {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    return await handleResponse(res);
  },

  async register(username, email, password) {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });
    return await handleResponse(res);
  },

  async getMe(token) {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    return await handleResponse(res);
  },

  async logout(token) {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', headers });
    } catch {
      // client-side cleanup regardless
    }
    localStorage.removeItem('smartpark_token');
    localStorage.removeItem('smartpark_user');
  },

  // Check whether a first-run admin setup is needed
  async hasAdmin() {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/has-admin`);
      const data = await handleResponse(res);
      return data.has_admin;
    } catch {
      return true; // assume admin exists if unreachable (safer default)
    }
  },

  // First-run admin setup (only works when no admin exists yet)
  async setupAdmin(username, email, password) {
    const res = await fetch(`${API_BASE_URL}/auth/setup-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password })
    });
    return await handleResponse(res);
  },

  // Forgot password — returns reset_token in response for dev/demo
  async forgotPassword(identifier) {
    const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier })
    });
    return await handleResponse(res);
  },

  // Reset password using the token returned by forgotPassword()
  async resetPassword(resetToken, newPassword) {
    const res = await fetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reset_token: resetToken, new_password: newPassword })
    });
    return await handleResponse(res);
  },

  async getRecommendations({ user_latitude, user_longitude, radius_meters = 3000, vehicle_type = '4XL car', sort_by = 'smart_score' }) {
    const res = await fetch(`${API_BASE_URL}/recommendations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_latitude,
        user_longitude,
        radius_meters,
        vehicle_type,
        sort_by
      })
    });
    return await handleResponse(res);
  },

  async predictOccupancy(payload) {
    const res = await fetch(`${API_BASE_URL}/prediction/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return await handleResponse(res);
  },

  async getForecast(parkingName, hour = 14) {
    const params = new URLSearchParams({
      parking_name: parkingName,
      hour: hour.toString()
    });
    const res = await fetch(`${API_BASE_URL}/prediction/forecast?${params.toString()}`);
    return await handleResponse(res);
  },

  async getModelMetadata() {
    const res = await fetch(`${API_BASE_URL}/prediction/models`);
    return await handleResponse(res);
  },

  async getAnalyticsOverview(token) {
    const activeToken = token || localStorage.getItem('smartpark_token');
    const headers = activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
    const res = await fetch(`${API_BASE_URL}/analytics/overview`, { headers });
    return await handleResponse(res);
  },

  async getMonitoredLots(token) {
    const activeToken = token || localStorage.getItem('smartpark_token');
    const headers = activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
    const res = await fetch(`${API_BASE_URL}/analytics/lots`, { headers });
    return await handleResponse(res);
  },

  async getAvailabilityGraph({ latitude, longitude, radius = 3000, hour = 14, vehicle_type = '4XL car' }) {
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      radius: radius.toString(),
      hour: hour.toString(),
      vehicle_type: vehicle_type
    });
    const res = await fetch(`${API_BASE_URL}/analytics/availability-graph?${params.toString()}`);
    return await handleResponse(res);
  },

  async getNearestMetro(latitude, longitude, maxRadius = 1200) {
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      max_radius_meters: maxRadius.toString()
    });
    const res = await fetch(`${API_BASE_URL}/metro/nearest?${params.toString()}`);
    return await handleResponse(res);
  }
};
