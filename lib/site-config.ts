/**
 * Site-wide brand and attribution config. Components read from here so the
 * logo, colours and footer credit can change without touching markup.
 *
 * Colours are sampled directly from the LAUMSA emblem: the blue ring, the
 * cream field, the gold gear and the red centre disc. The interface palette in
 * globals.css is mapped from these values.
 */
export const SITE_CONFIG = {
  name: "Friendship Wrapped",
  year: 2026,
  association: "LAUMSA",
  associationFullName:
    "Ladoke Akintola University Medical Students' Association",
  credit: {
    name: "Ogunlade Victor",
    label: "Infinite",
  },
  brand: {
    logo: "/brand/laumsa-logo.webp",
    logoAlt: "LAUMSA — Ladoke Akintola University Medical Students' Association",
    colors: {
      blue: "#0365a8",
      cream: "#fffdf5",
      gold: "#bc9e5d",
      red: "#c04030",
      ink: "#171310",
    },
  },
} as const;
