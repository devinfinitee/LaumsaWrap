import type { Metadata, Viewport } from "next";
import {
  Playfair_Display,
  Poppins,
  Spline_Sans_Mono,
} from "next/font/google";
import "./globals.css";

const displayFont = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
  style: ["normal", "italic"],
  weight: ["400", "500", "600", "700", "800"],
});

const bodyFont = Poppins({
  subsets: ["latin"],
  variable: "--font-poppins",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const monoFont = Spline_Sans_Mono({
  subsets: ["latin"],
  variable: "--font-spline",
  display: "swap",
  weight: ["400", "500", "600"],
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
