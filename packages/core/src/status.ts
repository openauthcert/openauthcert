/**
 * Certification lifecycle helpers. Pure — safe to import in the browser.
 *
 * A badge's stored `status` is a signed, point-in-time attestation. Expiry,
 * however, is intrinsic and time-based (like a TLS certificate): a correctly
 * signed `certified` badge is reported as "expired" once `expires_at` passes,
 * with no re-signing required. Revocation remains an explicit signed status.
 */
import type { Badge, EffectiveStatus } from "./types.js";

/** Default certification validity window applied at issue/sign time. */
export const DEFAULT_VALIDITY_MONTHS = 12;

/**
 * True when `expires_at` is at or before `now` (ms epoch).
 * Fails **closed**: a missing or unparseable `expires_at` reads as expired, so
 * a malformed badge can never appear indefinitely valid.
 */
export function isExpired(
  badge: Pick<Badge, "expires_at">,
  now: number = Date.now(),
): boolean {
  if (!badge.expires_at) return true;
  const expiry = Date.parse(badge.expires_at);
  if (!Number.isFinite(expiry)) return true;
  return now >= expiry;
}

/**
 * The lifecycle state to display/enforce: revocation wins, then expiry of an
 * otherwise-certified badge, otherwise the stored status.
 */
export function effectiveStatus(
  badge: Pick<Badge, "status" | "expires_at" | "revoked_at">,
  now: number = Date.now(),
): EffectiveStatus {
  if (badge.status === "revoked") return "revoked";
  if (badge.status === "certified" && isExpired(badge, now)) return "expired";
  return badge.status;
}

/** A badge currently conferring certification: certified and not yet expired. */
export function isCurrentlyCertified(
  badge: Pick<Badge, "status" | "expires_at" | "revoked_at">,
  now: number = Date.now(),
): boolean {
  return effectiveStatus(badge, now) === "certified";
}

/**
 * RFC 3339 instant `months` after the given ISO instant, normalized to a
 * trailing "Z" (UTC, seconds precision). Clamps to the target month's end
 * instead of overflowing (Jan 31 + 1 month → Feb 28/29, never Mar 2/3).
 */
export function addMonthsIso(iso: string, months: number): string {
  const src = new Date(iso);
  if (!Number.isFinite(src.getTime())) {
    throw new Error(`invalid ISO timestamp: ${iso}`);
  }
  const day = src.getUTCDate();
  // Build the target month at day 1 (always valid), then clamp the day.
  const target = new Date(
    Date.UTC(
      src.getUTCFullYear(),
      src.getUTCMonth() + months,
      1,
      src.getUTCHours(),
      src.getUTCMinutes(),
      src.getUTCSeconds(),
    ),
  );
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** Current UTC instant as a badge timestamp (seconds precision, trailing Z). */
export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}
