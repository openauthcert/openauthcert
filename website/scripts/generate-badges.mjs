// Generates an embeddable status SVG for every registry badge into
// docs/public/badges/<vendor>/<application>/<version>.svg. The status is the
// *effective* status (certified flips to "expired" once expires_at passes), so
// the nightly site rebuild keeps embedded badges current.
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { effectiveStatus } from "@openauthcert/core";

const registryRoot = fileURLToPath(
  new URL("../../registry/badge-registry", import.meta.url),
);
const outRoot = fileURLToPath(new URL("../docs/public/badges", import.meta.url));

// Brand status palette (keep in sync with theme/custom.css).
const COLORS = {
  certified: "#10B981",
  expired: "#64748B",
  revoked: "#DC2626",
  pending: "#D97706",
  denied: "#DC2626",
};

function esc(s) {
  return String(s).replace(/[<>&"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c],
  );
}

/**
 * Render one status badge. `variant`:
 *   - "default": dark label panel — reads well on light vendor pages;
 *   - "white":   white label panel + hairline border — for dark vendor pages
 *                or anyone wanting a light badge. Served as `<version>-white.svg`.
 */
function svg(status, variant = "default") {
  const right = status;
  const color = COLORS[status] ?? "#64748B";
  const label = "OpenAuthCert";
  const lw = 96;
  const rw = 14 + right.length * 6.5;
  const w = Math.ceil(lw + rw);
  const white = variant === "white";
  const labelBg = white ? "#FFFFFF" : "#1E293B";
  const labelFg = white ? "#1E293B" : "#FFFFFF";
  // The white panel needs a hairline so the badge doesn't dissolve on white pages.
  const border = white
    ? `<rect x="0.5" y="0.5" width="${w - 1}" height="19" rx="3" fill="none" stroke="#CBD5E1"/>`
    : "";
  const sheen = white ? "" : `<rect width="${w}" height="20" fill="url(#s)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(label)}: ${esc(right)}">
  <linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
  <clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${lw}" height="20" fill="${labelBg}"/>
    <rect x="${lw}" width="${w - lw}" height="20" fill="${color}"/>
    ${sheen}
  </g>
  ${border}
  <g text-anchor="middle" font-family="Verdana,DejaVu Sans,Geneva,sans-serif" font-size="11">
    <text x="${lw / 2}" y="14" fill="${labelFg}">${esc(label)}</text>
    <text x="${lw + (w - lw) / 2}" y="14" fill="#fff">${esc(right)}</text>
  </g>
</svg>
`;
}

function walk(dir, found = []) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const stat = lstatSync(full); // lstat: never follow symlinks out of the tree
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) walk(full, found);
    else if (name.endsWith(".json")) found.push(full);
  }
  return found;
}

const outBase = resolve(outRoot);
let count = 0;
for (const file of walk(registryRoot)) {
  const badge = JSON.parse(readFileSync(file, "utf8"));
  const status = effectiveStatus(badge);
  // Derive path segments from the trusted on-disk path, not badge fields.
  const parts = relative(registryRoot, file).split(sep);
  if (parts.length !== 3) continue;
  const [vendor, application, filename] = parts;
  const version = filename.replace(/\.json$/, "");
  const dir = resolve(outBase, vendor, application);
  if (dir !== outBase && !dir.startsWith(outBase + sep)) {
    throw new Error(`refusing to write outside ${outRoot}: ${relative(registryRoot, file)}`);
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${version}.svg`), svg(status));
  writeFileSync(join(dir, `${version}-white.svg`), svg(status, "white"));
  count += 1;
}
console.log(`generated ${count * 2} status badge SVG(s) (default + white) -> ${outRoot}`);
