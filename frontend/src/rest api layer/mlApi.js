const ML_BASE_URL = (
  import.meta.env.VITE_ML_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function mlRequest(endpoint, options = {}) {
  const url = `${ML_BASE_URL}${endpoint}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `ML API error ${res.status}`);
  }
  return res.json();
}

export const mlApi = {
 
  recommend: (payload) =>
    mlRequest("/recommend", {
      method: "POST",
      body: JSON.stringify(payload),
    }),


  getGenres: () => mlRequest("/genres"),

  
  searchMovies: (q, limit = 10) =>
    mlRequest(`/movies/search?q=${encodeURIComponent(q)}&limit=${limit}`),

  assistantChat: (messages) =>
    mlRequest("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages }),
    }),

  health: () => mlRequest("/health"),
};

export default mlApi;
