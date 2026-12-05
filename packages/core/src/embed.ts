/**
 * Embed URL helpers for the status badge / click-to-registry widget. Pure —
 * safe to import in the browser. The standalone `embed.js` widget mirrors
 * these strings; keep them in sync.
 */
import type { Badge } from "./types.js";

type BadgeSlugParts = Pick<Badge, "vendor" | "application" | "version">;

export const DEFAULT_SITE_URL = "https://openauthcert.org";

/** Trim trailing slashes in linear time (no regex backtracking on hostile input). */
function trimTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url.charCodeAt(end - 1) === 0x2f /* '/' */) end -= 1;
  return url.slice(0, end);
}

/**
 * Status-SVG color variants. `default` has a dark label panel (reads well on
 * light pages); `white` has a white label panel with a hairline border (for
 * vendors whose pages are dark, or who want a light badge).
 */
export type BadgeSvgVariant = "default" | "white";

function variantSuffix(variant: BadgeSvgVariant): string {
  return variant === "white" ? "-white" : "";
}

/** Site-root path of a badge's status SVG, e.g. `/badges/acme/cloud-sso/1.0.0.svg`. */
export function statusSvgPath(
  b: BadgeSlugParts,
  variant: BadgeSvgVariant = "default",
): string {
  return `/badges/${encodeURIComponent(b.vendor)}/${encodeURIComponent(
    b.application,
  )}/${encodeURIComponent(b.version)}${variantSuffix(variant)}.svg`;
}

/** Absolute URL of a badge's status SVG. */
export function statusSvgUrl(
  b: BadgeSlugParts,
  siteUrl: string = DEFAULT_SITE_URL,
  variant: BadgeSvgVariant = "default",
): string {
  return `${trimTrailingSlashes(siteUrl)}${statusSvgPath(b, variant)}`;
}

/**
 * Deep link to the registry pre-filtered to this badge's vendor + application.
 * The registry page hydrates these query params on first load.
 */
export function registryDeepLink(
  b: Pick<Badge, "vendor" | "application">,
  siteUrl: string = DEFAULT_SITE_URL,
): string {
  const base = trimTrailingSlashes(siteUrl);
  const q = new URLSearchParams({ vendor: b.vendor, app: b.application });
  return `${base}/registry?${q.toString()}`;
}
