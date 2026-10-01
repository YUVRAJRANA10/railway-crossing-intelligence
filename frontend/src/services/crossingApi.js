const API_URL = "http://localhost:5000";

export async function getCrossingStatus() {
  const response = await fetch(`${API_URL}/api/crossing/status`);

  if (!response.ok) {
    throw new Error("Failed to fetch crossing status");
  }

  return response.json();
}
