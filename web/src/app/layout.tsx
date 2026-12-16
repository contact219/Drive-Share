import "../index.css";
import React from "react";
import { Providers } from "./providers";

export const metadata = {
  title: "Rush — Rent Cars From People Near You",
  description: "Rush is a peer-to-peer car sharing marketplace. Book cars by the hour or day from trusted local hosts, or list your own car and earn.",
  applicationName: "Rush",
};

export const viewport = {
  themeColor: "#07090f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Runs before React loads so the browser's one-time install offer is never missed,
// and registers the service worker that makes the site installable.
const INSTALL_BOOTSTRAP = `
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.__rushInstallPrompt = e;
  window.dispatchEvent(new Event('rush:installable'));
});
window.addEventListener('appinstalled', function () {
  window.__rushInstallPrompt = null;
  window.dispatchEvent(new Event('rush:installed'));
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_BOOTSTRAP }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
