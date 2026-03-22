/**
 * Returns the base URL for all API calls.
 *
 * In development / Replit: empty string → calls go to same origin (/api/...)
 * On Netlify (or any static host): set VITE_API_URL to your backend URL, e.g.
 *   VITE_API_URL=https://my-api.railway.app
 * then calls become: https://my-api.railway.app/api/...
 */
export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/**
 * Builds a full API URL from a path like "/api/chat".
 * Usage: apiUrl("/api/chat") → "https://my-api.railway.app/api/chat"
 */
export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}
