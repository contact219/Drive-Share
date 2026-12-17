import type { Metadata } from "next";
import ClientApp from "./ClientApp";
import { SITE_URL, apiFetch, type CityMeta } from "../../lib/site";

type Params = { params: { slug?: string[] } };

const citySlugOf = (slug?: string[]) => (slug?.[0] === "cars" && slug[1] === "in" && slug[2] ? slug[2] : null);

// Always fetched fresh: a renamed or removed service area must not keep its old
// name on its page. Next memoizes this within one request, so the metadata and
// the page share a single API call.
const getCity = (slug: string) => apiFetch<CityMeta>(`/cities/${encodeURIComponent(slug)}`, 0);

// The admin console installs as its own app ("Rush Admin") with its own icon and start page.
// City pages get their own title, description and canonical URL for search engines.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const isAdmin = params.slug?.[0] === "admin";
  const base: Metadata = {
    metadataBase: new URL(SITE_URL),
    manifest: isAdmin ? "/admin.webmanifest" : "/manifest.webmanifest",
    appleWebApp: { capable: true, title: isAdmin ? "Rush Admin" : "Rush", statusBarStyle: "black" },
    icons: {
      icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
      apple: isAdmin ? "/icons/admin-apple-touch-icon.png" : "/icons/apple-touch-icon.png",
    },
  };
  if (isAdmin) return { ...base, robots: { index: false, follow: false } };

  const slug = citySlugOf(params.slug);
  if (slug) {
    const { data: c, status } = await getCity(slug);
    // A city that no longer exists (renamed, removed or mistyped): keep it out of search results.
    // Only on a real 404: if the API is down or erroring, don't tell search engines to drop the page.
    if (status === 404) return { ...base, robots: { index: false, follow: true } };
    if (!c) return base;
    const title = `Car rental in ${c.city}, ${c.stateCode} from local hosts | Rush`;
    const description = `Rent ${c.carCount > 0 ? `${c.carCount} cars` : "cars"} from trusted local hosts in ${c.city}, ${c.state}${c.fromDaily ? `, from $${Math.round(Number(c.fromDaily))}/day` : ""}. Hourly or daily, insurance options, free cancellation before pickup.`;
    return {
      ...base, title, description,
      alternates: { canonical: `/cars/in/${c.slug}` },
      openGraph: { title, description, url: `/cars/in/${c.slug}`, siteName: "Rush", type: "website" },
    };
  }
  if (params.slug?.[0] === "cars-for-sale") {
    const id = params.slug[1];
    if (!id) {
      return { ...base, title: "Cars for sale: inspected used cars from Rush", description: "Buy an inspected, reconditioned used car from Rush. Ask a question, book a test drive, or hold a car with a refundable deposit.", alternates: { canonical: "/cars-for-sale" } };
    }
    const { data: car, status } = await apiFetch<{ title: string; askingPrice: string; mileage: number | null; images: string[]; status: string }>(`/sales/${encodeURIComponent(id)}`, 0);
    if (status === 404) return { ...base, robots: { index: false, follow: true } };
    if (!car) return base;
    const title = `${car.title} for sale | Rush`;
    const description = `${car.title}${car.mileage != null ? `, ${car.mileage.toLocaleString("en-US")} miles` : ""}, $${Math.round(Number(car.askingPrice)).toLocaleString("en-US")}. Inspected and reconditioned by Rush. Book a test drive or hold it with a refundable deposit.`;
    return {
      ...base, title, description,
      ...(car.status === "sold" ? { robots: { index: false, follow: true } } : {}),
      alternates: { canonical: `/cars-for-sale/${id}` },
      openGraph: { title, description, url: `/cars-for-sale/${id}`, siteName: "Rush", type: "website", ...(car.images[0] ? { images: [car.images[0]] } : {}) },
    };
  }
  if (params.slug?.[0] === "locations") {
    return { ...base, title: "Rush locations: cities where you can rent cars", description: "Every city where you can rent a car from a local host on Rush.", alternates: { canonical: "/locations" } };
  }
  return base;
}

export default async function CatchAllPage({ params }: Params) {
  const slug = citySlugOf(params.slug);
  const c = slug ? (await getCity(slug)).data : null;
  return (
    <>
      {c && (
        <script
          type="application/ld+json"
          // Structured data so search engines understand the city page.
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "AutoRental",
            name: `Rush car rental in ${c.city}`,
            url: `${SITE_URL}/cars/in/${c.slug}`,
            areaServed: { "@type": "City", name: c.city, containedInPlace: { "@type": "State", name: c.state } },
            ...(c.fromDaily ? { priceRange: `From $${Math.round(Number(c.fromDaily))}/day` } : {}),
          }).replace(/</g, "\\u003c") }}
        />
      )}
      <ClientApp />
    </>
  );
}
