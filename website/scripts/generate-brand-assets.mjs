// Renders the committed brand PNG/ICO assets from the SVG sources in
// website/brand/ into website/docs/public/. Run LOCALLY (outputs are
// committed; CI never needs this): `node website/scripts/generate-brand-assets.mjs`
//
// Dependency-free apart from Playwright's Chromium (used as the rasterizer);
// the favicon.ico is written with a tiny inline PNG-in-ICO encoder.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const brandDir = fileURLToPath(new URL("../brand/", import.meta.url));
const outDir = fileURLToPath(new URL("../docs/public/", import.meta.url));
mkdirSync(outDir, { recursive: true });

const logoSvg = readFileSync(new URL("../brand/logo.svg", import.meta.url), "utf8");
const ogSvg = readFileSync(new URL("../brand/og-image.svg", import.meta.url), "utf8");

/** Render an SVG centred on a background at an exact pixel size. */
async function renderPng(page, { svg, size, pad = 0, background = "transparent", out }) {
  const inner = size - 2 * pad;
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;width:${size}px;height:${size}px;background:${background};display:grid;place-items:center">` +
      `<div style="width:${inner}px;height:${inner}px">${svg.replace("<svg ", `<svg width="${inner}" height="${inner}" `)}</div></body>`,
  );
  const buf = await page.screenshot({ omitBackground: background === "transparent" });
  writeFileSync(out, buf);
  console.log(`wrote ${out}`);
  return buf;
}

/** Minimal single-image ICO container around a PNG (valid for sizes >= 32px). */
function pngToIco(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size === 256 ? 0 : size, 0); // width
  entry.writeUInt8(size === 256 ? 0 : size, 1); // height
  entry.writeUInt8(0, 2); // palette
  entry.writeUInt8(0, 3); // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(png.length, 8); // data size
  entry.writeUInt32LE(22, 12); // data offset (6 + 16)
  return Buffer.concat([header, entry, png]);
}

const browser = await chromium.launch();
const page = await browser.newPage();

// Favicon: the SVG itself + a 32px ICO fallback.
writeFileSync(`${outDir}favicon.svg`, logoSvg);
console.log(`wrote ${outDir}favicon.svg`);
const png32 = await renderPng(page, { svg: logoSvg, size: 32, out: `${outDir}favicon-32.png.tmp` });
writeFileSync(`${outDir}favicon.ico`, pngToIco(png32, 32));
console.log(`wrote ${outDir}favicon.ico`);
const { unlinkSync } = await import("node:fs");
unlinkSync(`${outDir}favicon-32.png.tmp`);

// Apple touch icon (opaque background, padded).
await renderPng(page, {
  svg: logoSvg,
  size: 180,
  pad: 22,
  background: "#F8FAFC",
  out: `${outDir}apple-touch-icon.png`,
});

// Web-manifest icons (opaque brand-dark background, padded → maskable-friendly).
for (const size of [192, 512]) {
  await renderPng(page, {
    svg: logoSvg,
    size,
    pad: Math.round(size * 0.12),
    background: "#0F172A",
    out: `${outDir}icon-${size}.png`,
  });
}

// Social preview.
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(
  `<body style="margin:0;width:1200px;height:630px">${ogSvg.replace("<svg ", '<svg width="1200" height="630" ')}</body>`,
);
writeFileSync(`${outDir}og-image.png`, await page.screenshot());
console.log(`wrote ${outDir}og-image.png`);

await browser.close();
console.log(`brand assets generated from ${brandDir}`);
