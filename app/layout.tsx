import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Friendship Wrapped 2026 · LAUMSA",
    template: "%s · Friendship Wrapped 2026",
  },
  description:
    "Twelve awards, one short questionnaire, and a personal Wrapped made from the friendships that carried you through the year.",
  applicationName: "Friendship Wrapped 2026",
  openGraph: {
    title: "Friendship Wrapped 2026",
    description:
      "Nominate the friends who made your year. Get a personal Wrapped you can keep.",
    type: "website",
    siteName: "Friendship Wrapped 2026",
  },
  twitter: {
    card: "summary",
    title: "Friendship Wrapped 2026",
    description:
      "Nominate the friends who made your year. Get a personal Wrapped you can keep.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#fff8f7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..800;1,400..700&family=Poppins:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
