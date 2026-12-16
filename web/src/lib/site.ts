/** Server-side helpers for metadata, the sitemap and robots.txt. */
export const SITE_URL = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://rush-enterprise.com").replace(/\/$/, "");
const API = process.env.API_INTERNAL_URL || "http://127.0.0.1:5000";

/**
 * GET from the API. `revalidate` is how many seconds a copy may be reused;
 * pass 0 to always ask the API (no stored copy that could go stale).
 * `status` is the HTTP status, or 0 when the API could not be reached.
 */
export async function apiFetch<T>(path: string, revalidate = 600): Promise<{ data: T | null; status: number }> {
  try {
    const res = await fetch(`${API}/api${path}`, revalidate === 0 ? { cache: "no-store" } : { next: { revalidate } });
    if (!res.ok) {
      if (res.status !== 404) console.warn(`[site] GET /api${path} failed: ${res.status}`);
      return { data: null, status: res.status };
    }
    return { data: (await res.json()) as T, status: res.status };
  } catch (err) {
    console.warn(`[site] GET /api${path} failed: ${err instanceof Error ? err.message : String(err)}`);
    return { data: null, status: 0 };
  }
}

/** Like apiFetch, but just the data (null on any failure). */
export async function apiGet<T>(path: string, revalidate = 600): Promise<T | null> {
  return (await apiFetch<T>(path, revalidate)).data;
}

export interface CityMeta { slug: string; city: string; state: string; stateCode: string; carCount: number; fromDaily: string | null; types?: string[] }
