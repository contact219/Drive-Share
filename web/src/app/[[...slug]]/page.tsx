import type { Metadata } from "next";
import ClientApp from "./ClientApp";

// The admin console installs as its own app ("Rush Admin") with its own icon and start page.
export function generateMetadata({ params }: { params: { slug?: string[] } }): Metadata {
  const isAdmin = params.slug?.[0] === "admin";
  return {
    manifest: isAdmin ? "/admin.webmanifest" : "/manifest.webmanifest",
    appleWebApp: { capable: true, title: isAdmin ? "Rush Admin" : "Rush", statusBarStyle: "black" },
    icons: {
      icon: [{ url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" }],
      apple: isAdmin ? "/icons/admin-apple-touch-icon.png" : "/icons/apple-touch-icon.png",
    },
  };
}

export default function CatchAllPage() {
  return <ClientApp />;
}
