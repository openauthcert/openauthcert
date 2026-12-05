/** Helpers for walking the nested badge registry tree. */
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { Badge } from "@openauthcert/core";

export interface RegistryEntry {
  /** Absolute path to the badge JSON file. */
  file: string;
  /** Path relative to the registry root, e.g. "acme-cloud/cloud-sso/1.0.0.json". */
  rel: string;
  badge: Badge;
}

/**
 * Recursively collect all `*.json` badge files under `root` (sorted,
 * symlinks skipped so the walk can never leave the registry tree).
 */
export function walkRegistry(root: string): RegistryEntry[] {
  const out: RegistryEntry[] = [];
  const visit = (dir: string): void => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name);
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        visit(full);
      } else if (name.endsWith(".json")) {
        const badge = JSON.parse(readFileSync(full, "utf8")) as Badge;
        out.push({ file: full, rel: relative(root, full), badge });
      }
    }
  };
  visit(root);
  return out;
}

/**
 * Verify that a badge lives at the canonical nested path
 * `<vendor>/<application>/<version>.json` and that those path segments match
 * the badge's own fields. Returns an error string, or null when consistent.
 */
export function pathConsistencyError(entry: RegistryEntry): string | null {
  const parts = entry.rel.split(sep);
  if (parts.length !== 3) {
    return `expected nested path <vendor>/<application>/<version>.json, got "${entry.rel}"`;
  }
  const [vendor, application, file] = parts as [string, string, string];
  const version = file.replace(/\.json$/, "");
  const { badge } = entry;
  if (badge.vendor !== vendor) {
    return `path vendor "${vendor}" != badge.vendor "${badge.vendor}"`;
  }
  if (badge.application !== application) {
    return `path application "${application}" != badge.application "${badge.application}"`;
  }
  if (badge.version !== version) {
    return `path version "${version}" != badge.version "${badge.version}"`;
  }
  return null;
}
