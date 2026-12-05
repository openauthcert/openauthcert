/**
 * Probe-backed automatic renewal.
 *
 * A certified badge whose `checks` endpoints have a clean nightly-probe record
 * does not need a fresh human review to renew: the probe has re-verified the
 * public signals every night since issuance. `renewCandidates` selects the
 * badges the probe can vouch for inside the renewal window:
 *
 *   - stored status `certified` and already signed;
 *   - at least one declared check (no checks -> nothing the probe can vouch
 *     for -> renewal stays a manual PR + review);
 *   - probe state shows a passing last run with zero consecutive failures;
 *   - `expires_at` within [now - graceDays, now + windowDays] — i.e. expiring
 *     soon, or recently expired but still inside the grace window.
 *
 * Renewal extends `expires_at` by the TTL from the OLD expiry (renewing early
 * never costs validity time; lapsing into grace never grants extra time) and
 * leaves `issued_at` — the original review date — untouched.
 */
import { type Badge } from "@openauthcert/core";
import { walkRegistry } from "./registry.js";
import type { ProbeState } from "./probe.js";

export const DEFAULT_RENEW_WINDOW_DAYS = 30;
export const DEFAULT_RENEW_GRACE_DAYS = 30;

const DAY_MS = 86_400_000;

export interface RenewCandidate {
  slug: string;
  /** Absolute path to the badge JSON file. */
  file: string;
  /** The expiry being extended (the OLD `expires_at`). */
  expires_at: string;
  reason: "expiring" | "grace";
}

export interface RenewCandidateOptions {
  windowDays?: number;
  graceDays?: number;
  now?: number;
}

function hasDeclaredChecks(badge: Badge): boolean {
  const checks = badge.checks ?? {};
  return Object.values(checks).some(
    (v) => typeof v === "string" && v.length > 0,
  );
}

export function renewCandidates(
  registryDir: string,
  state: ProbeState,
  opts: RenewCandidateOptions = {},
): RenewCandidate[] {
  const windowDays = opts.windowDays ?? DEFAULT_RENEW_WINDOW_DAYS;
  const graceDays = opts.graceDays ?? DEFAULT_RENEW_GRACE_DAYS;
  const now = opts.now ?? Date.now();
  const out: RenewCandidate[] = [];

  for (const { badge, file } of walkRegistry(registryDir)) {
    // Only badges the Initiative currently asserts; revoked/pending/denied
    // never auto-renew, and an unsigned badge has nothing to extend.
    if (badge.status !== "certified" || !badge.digital_signature) continue;
    if (!hasDeclaredChecks(badge)) continue;
    if (!badge.expires_at) continue;
    const expires = Date.parse(badge.expires_at);
    if (Number.isNaN(expires)) continue;
    if (now < expires - windowDays * DAY_MS) continue; // too early
    if (now > expires + graceDays * DAY_MS) continue; // grace window closed

    const slug = `${badge.vendor}/${badge.application}/${badge.version}`;
    const entry = state[slug];
    // Only a clean, passing probe record vouches for an unattended renewal.
    if (!entry || entry.lastResult !== "pass" || entry.consecutiveFailures !== 0) {
      continue;
    }

    out.push({
      slug,
      file,
      expires_at: badge.expires_at,
      reason: now <= expires ? "expiring" : "grace",
    });
  }

  return out;
}
