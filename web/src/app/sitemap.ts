import type { MetadataRoute } from "next";
import { SITE_URL, apiGet, type CityMeta } from "../lib/site";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [cities, vehicles, forSale] = await Promise.all([
    apiGet<CityMeta[]>("/cities"),
    apiGet<{ id: string; updatedAt?: string }[]>("/vehicles"),
    apiGet<{ id: string; createdAt?: string }[]>("/sales"),
  ]);
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/cars`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/locations`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/host`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/cars-for-sale`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    ...(forSale ?? []).map((v) => ({ url: `${SITE_URL}/cars-for-sale/${v.id}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...(cities ?? []).map((c) => ({ url: `${SITE_URL}/cars/in/${c.slug}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.85 })),
    ...(vehicles ?? []).map((v) => ({ url: `${SITE_URL}/cars/${v.id}`, lastModified: v.updatedAt ? new Date(v.updatedAt) : now, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
