// One-off helper: download latin woff2 subsets from Google Fonts into
// app/fonts so next/font/local can serve them without a build-time network call.
const fs = require("fs");
const path = require("path");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const REQUESTS = [
  {
    slug: "playfair",
    css: "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..800;1,400..700&display=swap",
  },
  {
    slug: "poppins",
    css: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap",
  },
  {
    slug: "spline",
    css: "https://fonts.googleapis.com/css2?family=Spline+Sans+Mono:wght@400;500;600&display=swap",
  },
];

const outDir = path.join(__dirname, "..", "app", "fonts");

function parseBlocks(css) {
  const blocks = css.match(/@font-face\s*{[^}]+}/g) || [];
  return blocks
    .map((block) => {
      const style = /font-style:\s*(\w+)/.exec(block)?.[1] || "normal";
      const weight = /font-weight:\s*([0-9 ]+);/.exec(block)?.[1]?.trim() || "400";
      const unicode = /unicode-range:\s*([^;]+);/.exec(block)?.[1] || "";
      const url = /url\((https:\/\/[^)]+\.woff2)\)/.exec(block)?.[1];
      return { style, weight, unicode, url };
    })
    .filter((b) => b.url && b.unicode.includes("U+0000-00FF"));
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  for (const req of REQUESTS) {
    const res = await fetch(req.css, { headers: { "User-Agent": UA } });
    const css = await res.text();
    const blocks = parseBlocks(css);
    for (const block of blocks) {
      const weightToken = block.weight.replace(/\s+/g, "_");
      const file = path.join(
        outDir,
        `${req.slug}-${block.style}-${weightToken}.woff2`,
      );
      const bin = await fetch(block.url, { headers: { "User-Agent": UA } });
      const buf = Buffer.from(await bin.arrayBuffer());
      fs.writeFileSync(file, buf);
      console.log(`${path.basename(file)} ${buf.length} bytes`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
