import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const outDir = path.join(process.cwd(), "public", "icons");
await mkdir(outDir, { recursive: true });

const BLUE = "#1e6bd6";

function svg({ maskable = false, rounded = true } = {}) {
  const bg = rounded
    ? `<rect width="512" height="512" rx="${maskable ? 0 : 112}" fill="${BLUE}"/>`
    : `<rect width="512" height="512" fill="${BLUE}"/>`;
  const radius = maskable ? 118 : 132;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  ${bg}
  <circle cx="256" cy="256" r="${radius}" fill="#ffffff"/>
  <path d="M211 ${256 - radius * 0.72} Q292 256 211 ${256 + radius * 0.72}" fill="none" stroke="${BLUE}" stroke-width="13" stroke-linecap="round"/>
  <path d="M170 ${256 - radius * 0.62} Q246 256 170 ${256 + radius * 0.62}" fill="none" stroke="${BLUE}" stroke-width="9" stroke-linecap="round"/>
  <path d="M302 ${256 - radius * 0.62} Q226 256 302 ${256 + radius * 0.62}" fill="none" stroke="${BLUE}" stroke-width="9" stroke-linecap="round"/>
</svg>`;
}

const targets = [
  { file: "icon-192.png", size: 192, svg: svg() },
  { file: "icon-512.png", size: 512, svg: svg() },
  { file: "icon-maskable-512.png", size: 512, svg: svg({ maskable: true }) },
  { file: "apple-touch-icon.png", size: 180, svg: svg({ rounded: false }) },
];

for (const target of targets) {
  await sharp(Buffer.from(target.svg))
    .resize(target.size, target.size)
    .png()
    .toFile(path.join(outDir, target.file));
  console.log("wrote", target.file);
}
