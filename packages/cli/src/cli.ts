#!/usr/bin/env node
/**
 * oac — the OpenAuthCert command-line tool.
 *
 * Commands:
 *   keygen                                  Generate an Ed25519 keypair.
 *   sign <badge.json> --seed-b64 <v>        Sign a badge in place (defaults
 *                                           issued_at=now, expires_at=+12mo;
 *                                           --ttl-months <n> overrides).
 *   verify <badge.json> --pub <v>           Verify a badge's signature.
 *   validate [--registry <dir>] --pub <v>   Validate the whole registry
 *                                           (path consistency + schema + signature).
 *   revoke <badge.json> --seed-b64 <v> [--notes <s>]   Revoke + re-sign.
 *   probe [--registry <dir>] [--out <dir>] [--state <f>] [--threshold <n>]
 *                                           Re-test live compliance; write dated
 *                                           evidence + revoke-list.json.
 *
 * `--seed-b64` and `--pub` accept a literal value, a bare path to an existing
 * file, or `@path`.
 */
import { parseArgs } from "node:util";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  generateKeyPair,
  privateKeyFromSeedB64,
  publicKeyFromPem,
  signBadge,
  verifyBadge,
  schemaErrors,
  addMonthsIso,
  nowIso,
  DEFAULT_VALIDITY_MONTHS,
  type Badge,
} from "@openauthcert/core";
import { walkRegistry, pathConsistencyError } from "./registry.js";
import { runProbe, DEFAULT_REVOKE_THRESHOLD } from "./probe.js";

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

/** Resolve a CLI value: `@path` (explicit file), a bare existing path, or a literal. */
function resolveValue(value: string): string {
  if (value.startsWith("@")) {
    return readFileSync(value.slice(1), "utf8").trim();
  }
  if (existsSync(value)) {
    return readFileSync(value, "utf8").trim();
  }
  return value;
}

/** Parse a numeric flag, requiring a positive integer. */
function parsePositiveInt(value: unknown, flag: string, fallback: number): number {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    fail(`${flag} must be a positive integer`);
  }
  return n;
}

function readBadge(path: string): Badge {
  return JSON.parse(readFileSync(path, "utf8")) as Badge;
}

function writeBadge(path: string, badge: Badge): void {
  writeFileSync(path, JSON.stringify(badge, null, 2) + "\n");
}

function cmdKeygen(): void {
  const { seedB64, publicKeyPem } = generateKeyPair();
  console.log("# OAC_PRIVATE_KEY_B64 (keep secret):");
  console.log(seedB64);
  console.log("\n# Public key (specs/badge-spec/public.pem):");
  process.stdout.write(publicKeyPem.endsWith("\n") ? publicKeyPem : publicKeyPem + "\n");
}

function cmdSign(positionals: string[], values: Record<string, unknown>): void {
  const badgePath = positionals[0] ?? fail("sign requires a <badge.json> path");
  const seed = values["seed-b64"];
  if (typeof seed !== "string") fail("sign requires --seed-b64 <value|@file>");
  const badge = readBadge(badgePath);
  // Default the certification window if the author didn't set one explicitly.
  if (!badge.issued_at) badge.issued_at = nowIso();
  if (!badge.expires_at) {
    const ttl = parsePositiveInt(
      values["ttl-months"],
      "--ttl-months",
      DEFAULT_VALIDITY_MONTHS,
    );
    badge.expires_at = addMonthsIso(badge.issued_at, ttl);
  }
  // Validate the body with a placeholder signature; the real one is set below.
  const errors = schemaErrors({ ...badge, digital_signature: "AA==" });
  if (errors.length) fail(`badge fails schema:\n  ${errors.join("\n  ")}`);
  const priv = privateKeyFromSeedB64(resolveValue(seed));
  badge.digital_signature = signBadge(badge, priv);
  writeBadge(badgePath, badge);
  console.log(`signed ${badgePath} (expires ${badge.expires_at})`);
}

function cmdVerify(positionals: string[], values: Record<string, unknown>): void {
  const badgePath = positionals[0] ?? fail("verify requires a <badge.json> path");
  const pubVal = values["pub"];
  if (typeof pubVal !== "string") fail("verify requires --pub <pem|@file>");
  const pub = publicKeyFromPem(resolveValue(pubVal));
  const badge = readBadge(badgePath);
  if (verifyBadge(badge, pub)) {
    console.log("valid");
  } else {
    console.log("invalid");
    process.exit(1);
  }
}

function cmdValidate(values: Record<string, unknown>): void {
  const registry =
    (values["registry"] as string | undefined) ?? "registry/badge-registry";
  const pubVal = values["pub"];
  if (typeof pubVal !== "string") fail("validate requires --pub <pem|@file>");
  const pub = publicKeyFromPem(resolveValue(pubVal));

  if (!existsSync(registry)) fail(`registry directory not found: ${registry}`);
  const entries = walkRegistry(registry);
  const problems: string[] = [];

  for (const entry of entries) {
    const pathErr = pathConsistencyError(entry);
    if (pathErr) problems.push(`${entry.rel}: ${pathErr}`);
    const errors = schemaErrors(entry.badge);
    for (const e of errors) problems.push(`${entry.rel}: schema ${e}`);
    // Applications may sit unsigned while pending/denied; everything the
    // Initiative asserts (certified/revoked) must carry a valid signature.
    const unsignedAllowed =
      (entry.badge.status === "pending" || entry.badge.status === "denied") &&
      !entry.badge.digital_signature;
    if (errors.length === 0 && !unsignedAllowed && !verifyBadge(entry.badge, pub)) {
      problems.push(`${entry.rel}: signature invalid`);
    }
  }

  if (problems.length) {
    console.error(`✗ ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`✓ ${entries.length} badge(s) valid`);
}

function cmdRevoke(positionals: string[], values: Record<string, unknown>): void {
  const badgePath = positionals[0] ?? fail("revoke requires a <badge.json> path");
  const seed = values["seed-b64"];
  if (typeof seed !== "string") fail("revoke requires --seed-b64 <value|@file>");
  const badge = readBadge(badgePath);
  badge.status = "revoked";
  badge.revoked_at = nowIso();
  const notes = values["notes"];
  if (typeof notes === "string") badge.notes = notes;
  const priv = privateKeyFromSeedB64(resolveValue(seed));
  badge.digital_signature = signBadge(badge, priv);
  writeBadge(badgePath, badge);
  console.log(`revoked ${badgePath}`);
}

/**
 * Probe live endpoints of every currently-certified badge, record dated
 * evidence + persistent failure counters, and write `revoke-list.json`
 * (ALWAYS rewritten — `[]` when nothing crossed the threshold, so stale slugs
 * can never drive automation).
 */
async function cmdProbe(values: Record<string, unknown>): Promise<void> {
  const registry =
    (values["registry"] as string | undefined) ?? "registry/badge-registry";
  const out = (values["out"] as string | undefined) ?? "registry/evidence";
  const statePath =
    (values["state"] as string | undefined) ?? join(out, "probe-state.json");
  const threshold = parsePositiveInt(
    values["threshold"],
    "--threshold",
    DEFAULT_REVOKE_THRESHOLD,
  );

  const { results, toRevoke } = await runProbe({ registry, out, statePath, threshold });

  const tally = (r: string): number => results.filter((x) => x.result === r).length;
  console.log(
    `probed ${results.length} certified badge(s): ` +
      `${tally("pass")} pass, ${tally("fail")} fail, ${tally("skip")} skip`,
  );

  const listPath = join(out, "revoke-list.json");
  writeFileSync(listPath, JSON.stringify(toRevoke, null, 2) + "\n");
  if (toRevoke.length) {
    console.log(
      `${toRevoke.length} badge(s) reached the revocation threshold (${threshold}) -> ${listPath}`,
    );
    for (const slug of toRevoke) console.log(`  REVOKE ${slug}`);
  }
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      "seed-b64": { type: "string" },
      pub: { type: "string" },
      registry: { type: "string" },
      out: { type: "string" },
      notes: { type: "string" },
      state: { type: "string" },
      threshold: { type: "string" },
      "ttl-months": { type: "string" },
    },
  });

  switch (command) {
    case "keygen":
      return cmdKeygen();
    case "sign":
      return cmdSign(positionals, values);
    case "verify":
      return cmdVerify(positionals, values);
    case "validate":
      return cmdValidate(values);
    case "revoke":
      return cmdRevoke(positionals, values);
    case "probe":
      return cmdProbe(values);
    default:
      fail(`unknown command "${command ?? ""}". See the header of cli.ts for usage.`);
  }
}

main().catch((err) => {
  console.error(`error: ${String(err)}`);
  process.exit(1);
});
