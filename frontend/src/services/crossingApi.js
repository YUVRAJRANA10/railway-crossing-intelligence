import { auth } from "../firebase.js";

// Use VITE_API_URL in production (set in your hosting environment or .env.local).
// Falls back to the local dev backend.
const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

// Get an optional Firebase token for public read requests.
async function getOptionalAuthHeaders() {
  const user = auth.currentUser;

  if (!user) {
    return {};
  }

  const idToken = await user.getIdToken();

  return {
    Authorization: `Bearer ${idToken}`,
  };
}

// Require a Firebase token for contributions.
async function getAuthHeaders() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please sign in with Google to contribute.");
  }

  const idToken = await user.getIdToken();

  return {
    Authorization: `Bearer ${idToken}`,
    "Content-Type": "application/json",
  };
}

// Public: load available crossings (supports optional server-side search & state filters).
export async function getCrossings(params = {}) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  if (params.state) qs.set("state", params.state);
  if (params.district) qs.set("district", params.district);
  if (params.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const response = await fetch(`${API_URL}/api/crossing/list${suffix}`);

  if (!response.ok) {
    throw new Error("Failed to fetch crossings");
  }

  const data = await response.json();
  return data.crossings;
}

// Public: resolve crossing metadata by shareable slug.
export async function getCrossingBySlug(slug) {
  if (!slug) return null;
  const response = await fetch(
    `${API_URL}/api/crossing/slug/${encodeURIComponent(slug)}`
  );
  if (!response.ok) return null;
  const data = await response.json();
  return data.crossing || null;
}

// Public: fetch State -> District -> City summary counts.
export async function getCrossingLocations() {
  const response = await fetch(`${API_URL}/api/crossing/locations`);
  if (!response.ok) return [];
  const data = await response.json();
  return data.locations || [];
}

// Public: load nearest crossings sorted by distance in km.
export async function getNearbyCrossings(lat, lng, limit = 50) {
  const response = await fetch(
    `${API_URL}/api/crossing/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&limit=${encodeURIComponent(limit)}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch nearby crossings");
  }

  const data = await response.json();
  return data.crossings || [];
}

// Public: load crossing status.
export async function getCrossingStatus(crossingId) {
  if (!crossingId) {
    throw new Error("Crossing ID is required");
  }

  const response = await fetch(
    `${API_URL}/api/crossing/${crossingId}/status`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch crossing status");
  }

  return response.json();
}

// Public: load strong-history peak-hour insights (returns ready: false until enough history exists).
export async function getCrossingInsights(crossingId) {
  if (!crossingId) {
    return null;
  }

  const response = await fetch(
    `${API_URL}/api/crossing/${crossingId}/insights`
  );

  if (!response.ok) {
    return null;
  }

  return response.json();
}

// Public: anyone can read counts.
// Signed-in users can also retrieve their own report.
export async function getGateReports(crossingId) {
  const headers = await getOptionalAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/reports/${crossingId}`,
    { headers }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch gate reports");
  }

  return data;
}

// Authenticated: submit or change a gate report.
export async function submitGateReport(crossingId, type) {
  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/reports/${crossingId}`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ type }),
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to submit gate report");
  }

  return data;
}

// Authenticated: remove the current user's gate report.
export async function removeGateReport(crossingId) {
  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/reports/${crossingId}`,
    {
      method: "DELETE",
      headers,
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to remove gate report");
  }

  return data;
}

// Public: anyone can read messages.
// Signed-in users send a token so the backend can identify their messages.
export async function getMessages(crossingId) {
  const headers = await getOptionalAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/messages/${crossingId}`,
    { headers }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to load commuter messages");
  }

  return data;
}

// Authenticated: send a commuter message.
export async function sendMessage(crossingId, { type, text }) {
  const headers = await getAuthHeaders();

  const response = await fetch(
    `${API_URL}/api/messages/${crossingId}`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ type, text }),
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to send commuter message");
  }

  return data;
}