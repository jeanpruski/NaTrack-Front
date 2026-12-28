export const API_BASE = window.__API_BASE__ || process.env.REACT_APP_API_BASE || "/api";

export async function apiJson(method, path, body, token, signal) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(API_BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
    signal,
  });
  if (!response.ok) {
    const errors = {
      400: "Vérifie les données saisies.",
      401: "Reconnecte-toi pour continuer.",
      403: "Action réservée au propriétaire de cette séance.",
      404: "Séance introuvable.",
      409: "Vérifie la connexion de ton compte Strava.",
      429: "Limite Strava atteinte. Réessaie plus tard.",
    };
    throw Object.assign(
      new Error(errors[response.status] || "Le serveur ne répond pas. Réessaie dans un instant."),
      {
        status: response.status,
      },
    );
  }
  if (response.status === 204) return null;
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("L’API NaTrack est indisponible.");
  }
  return response.json();
}

export const apiGet = (path, token, signal) => apiJson("GET", path, null, token, signal);
