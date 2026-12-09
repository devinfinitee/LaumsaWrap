import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const displayFont = localFont({
  src: [
    {
      path: "./fonts/playfair-normal-400_800.woff2",
      weight: "400 800",
      style: "normal",
    },
    {
      path: "./fonts/playfair-italic-400_700.woff2",
      weight: "400 700",
      style: "italic",
    },
  ],
  variable: "--font-playfair",
  display: "swap",
  fallback: ["Iowan Old Style", "Georgia", "serif"],
});

const bodyFont = localFont({
  src: [
    { path: "./fonts/poppins-normal-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-normal-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-normal-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-normal-700.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-poppins",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
});

const monoFont = localFont({
  src: "./fonts/spline-normal-400.woff2",
  weight: "400 700",
  style: "normal",
  variable: "--font-spline",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "monospace"],
});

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
    <html
      lang="en"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
