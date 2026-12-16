/** Server-side helpers for metadata, the sitemap and robots.txt. */
export const SITE_URL = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://rush-enterprise.com").replace(/\/$/, "");
const API = process.env.API_INTERNAL_URL || "http://127.0.0.1:5000";

/**
 * GET from the API. `revalidate` is how many seconds a copy may be reused;
 * pass 0 to always ask the API (no stored copy that could go stale).
 */
export async function apiGet<T>(path: string, revalidate = 600): Promise<T | null> {
  try {
    const res = await fetch(`${API}/api${path}`, revalidate === 0 ? { cache: "no-store" } : { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface CityMeta { slug: string; city: string; state: string; stateCode: string; carCount: number; fromDaily: string | null; types?: string[] }
