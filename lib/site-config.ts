/**
 * Site-wide brand and attribution config. Components read from here so the
 * logo, colours and footer credit can change without touching markup.
 *
 * Colours are sampled from the LAUMSA emblem: the blue ring, the cream field,
 * the gold gear and the red centre disc. The existing burgundy/rose theme is
 * kept for interface surfaces; these values are the source for brand accents.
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
      blue: "#1b5aa0",
      cream: "#f3e7c3",
      gold: "#c6a053",
      red: "#b02a2f",
      ink: "#171310",
    },
  },
} as const;
