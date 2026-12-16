/** Server-side helpers for metadata, the sitemap and robots.txt. */
export const SITE_URL = (process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://rush-enterprise.com").replace(/\/$/, "");
const API = process.env.API_INTERNAL_URL || "http://127.0.0.1:5000";

export async function apiGet<T>(path: string, revalidate = 600): Promise<T | null> {
  try {
    const res = await fetch(`${API}/api${path}`, { next: { revalidate } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export interface CityMeta { slug: string; city: string; state: string; stateCode: string; carCount: number; fromDaily: string | null; types?: string[] }
