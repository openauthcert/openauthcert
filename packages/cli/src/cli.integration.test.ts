/**
 * End-to-end CLI integration: drives the BUILT dist/cli.js as a child process
 * through the full lifecycle (keygen → sign → verify → tamper → validate →
 * revoke). Requires `pnpm build` to have run (vitest runs after build in CI;
 * locally `pnpm -r build` precedes `pnpm -r test`).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

async function oac(args: string[], cwd: string): Promise<CliResult> {
  try {
    const { stdout, stderr } = await run(process.execPath, [CLI, ...args], { cwd });
    return { code: 0, stdout, stderr };
  } catch (err) {
    const e = err as { code?: number; stdout?: string; stderr?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

describe("oac CLI integration", () => {
  let work: string;
  let seedPath: string;
  let pubPath: string;
  const badgeRel = join("registry", "acme-cloud", "cloud-sso", "1.0.0.json");

  beforeAll(() => {
    expect(existsSync(CLI), `built CLI missing at ${CLI}; run pnpm build first`).toBe(true);
    work = mkdtempSync(join(tmpdir(), "oac-e2e-"));
  });
  afterAll(() => rmSync(work, { recursive: true, force: true }));

  it("keygen emits a seed and a PEM", async () => {
    const r = await oac(["keygen"], work);
    expect(r.code).toBe(0);
    const seed = r.stdout.split("\n")[1]!.trim();
    expect(Buffer.from(seed, "base64")).toHaveLength(32);
    const pem = r.stdout.slice(r.stdout.indexOf("-----BEGIN"));
    expect(pem).toContain("BEGIN PUBLIC KEY");
    seedPath = join(work, "seed.b64");
    pubPath = join(work, "public.pem");
    writeFileSync(seedPath, seed + "\n");
    writeFileSync(pubPath, pem);
  });

  it("sign defaults the dates and signs in place", async () => {
    mkdirSync(join(work, "registry", "acme-cloud", "cloud-sso"), { recursive: true });
    writeFileSync(
      join(work, badgeRel),
      JSON.stringify(
        {
          vendor: "acme-cloud",
          application: "cloud-sso",
          version: "1.0.0",
          badge_type: "free-oidc-support",
          status: "certified",
          digital_signature: "",
        },
        null,
        2,
      ),
    );
    const r = await oac(["sign", badgeRel, "--seed-b64", `@${seedPath}`], work);
    expect(r.code, r.stderr).toBe(0);
    const badge = JSON.parse(readFileSync(join(work, badgeRel), "utf8"));
    expect(badge.issued_at).toMatch(/Z$/);
    expect(badge.expires_at).toMatch(/Z$/);
    expect(Date.parse(badge.expires_at)).toBeGreaterThan(Date.parse(badge.issued_at));
    expect(badge.digital_signature.length).toBeGreaterThan(40);
  });

  it("verify accepts the signed badge and rejects a tampered one", async () => {
    const ok = await oac(["verify", badgeRel, "--pub", pubPath], work);
    expect(ok.code).toBe(0);
    expect(ok.stdout).toContain("valid");

    const tampered = JSON.parse(readFileSync(join(work, badgeRel), "utf8"));
    tampered.notes = "tampered";
    const tamperedPath = join(work, "tampered.json");
    writeFileSync(tamperedPath, JSON.stringify(tampered));
    const bad = await oac(["verify", "tampered.json", "--pub", pubPath], work);
    expect(bad.code).toBe(1);
    expect(bad.stdout).toContain("invalid");
  });

  it("validate passes a clean registry and fails a path mismatch", async () => {
    const ok = await oac(["validate", "--registry", "registry", "--pub", pubPath], work);
    expect(ok.code, ok.stderr).toBe(0);
    expect(ok.stdout).toContain("✓ 1 badge(s) valid");

    // Copy the signed badge into a mismatched path.
    mkdirSync(join(work, "registry", "other-vendor", "cloud-sso"), { recursive: true });
    writeFileSync(
      join(work, "registry", "other-vendor", "cloud-sso", "1.0.0.json"),
      readFileSync(join(work, badgeRel)),
    );
    const bad = await oac(["validate", "--registry", "registry", "--pub", pubPath], work);
    expect(bad.code).toBe(1);
    expect(bad.stderr).toMatch(/vendor/);
    rmSync(join(work, "registry", "other-vendor"), { recursive: true, force: true });
  });

  it("revoke re-signs with revoked status and still validates", async () => {
    const r = await oac(
      ["revoke", badgeRel, "--seed-b64", `@${seedPath}`, "--notes", "e2e revocation"],
      work,
    );
    expect(r.code, r.stderr).toBe(0);
    const badge = JSON.parse(readFileSync(join(work, badgeRel), "utf8"));
    expect(badge.status).toBe("revoked");
    expect(badge.revoked_at).toMatch(/Z$/);
    expect(badge.notes).toBe("e2e revocation");

    const verify = await oac(["verify", badgeRel, "--pub", pubPath], work);
    expect(verify.code).toBe(0);
    const validate = await oac(
      ["validate", "--registry", "registry", "--pub", pubPath],
      work,
    );
    expect(validate.code, validate.stderr).toBe(0);
  });

  it("validate accepts an unsigned pending application", async () => {
    mkdirSync(join(work, "registry", "new-vendor", "new-app"), { recursive: true });
    writeFileSync(
      join(work, "registry", "new-vendor", "new-app", "2.0.json"),
      JSON.stringify({
        vendor: "new-vendor",
        application: "new-app",
        version: "2.0",
        badge_type: "free-saml-support",
        status: "pending",
        issued_at: "2026-12-05T00:00:00Z",
        expires_at: "2027-12-05T00:00:00Z",
        digital_signature: "",
      }),
    );
    const r = await oac(["validate", "--registry", "registry", "--pub", pubPath], work);
    expect(r.code, r.stderr).toBe(0);
    rmSync(join(work, "registry", "new-vendor"), { recursive: true, force: true });
  });

  it("renew extends a probe-vouched badge by 12 months and re-signs it", async () => {
    const DAY = 86_400_000;
    const oldExpiry = new Date(Date.now() + 15 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z");
    const rel = join("registry", "renew-vendor", "sso", "1.0.0.json");
    mkdirSync(join(work, "registry", "renew-vendor", "sso"), { recursive: true });
    writeFileSync(
      join(work, rel),
      JSON.stringify({
        vendor: "renew-vendor",
        application: "sso",
        version: "1.0.0",
        badge_type: "free-oidc-support",
        status: "certified",
        issued_at: new Date(Date.now() - 350 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z"),
        expires_at: oldExpiry,
        checks: { oidc_discovery: "https://sso.example.org/.well-known/openid-configuration" },
        digital_signature: "",
      }),
    );
    const signed = await oac(["sign", rel, "--seed-b64", `@${seedPath}`], work);
    expect(signed.code, signed.stderr).toBe(0);

    const statePath = join(work, "probe-state.json");
    writeFileSync(
      statePath,
      JSON.stringify({
        "renew-vendor/sso/1.0.0": {
          consecutiveFailures: 0,
          lastResult: "pass",
          lastChecked: new Date().toISOString(),
        },
      }),
    );

    const dry = await oac(
      ["renew", "--registry", "registry", "--state", statePath, "--dry-run"],
      work,
    );
    expect(dry.code, dry.stderr).toBe(0);
    expect(dry.stdout).toContain("WOULD RENEW renew-vendor/sso/1.0.0");

    const real = await oac(
      ["renew", "--registry", "registry", "--state", statePath, "--seed-b64", `@${seedPath}`],
      work,
    );
    expect(real.code, real.stderr).toBe(0);
    expect(real.stdout).toContain("renewed 1 badge(s)");

    const badge = JSON.parse(readFileSync(join(work, rel), "utf8"));
    // Extended from the OLD expiry, one TTL (12 months) later; issuance untouched.
    const o = new Date(oldExpiry);
    expect(new Date(badge.expires_at).getUTCFullYear()).toBe(o.getUTCFullYear() + 1);
    expect(badge.status).toBe("certified");

    const verify = await oac(["verify", rel, "--pub", pubPath], work);
    expect(verify.code).toBe(0);

    // A second run finds nothing: the expiry has moved out of the window.
    const again = await oac(
      ["renew", "--registry", "registry", "--state", statePath, "--dry-run"],
      work,
    );
    expect(again.code).toBe(0);
    expect(again.stdout).toContain("no badges are due");
    rmSync(join(work, "registry", "renew-vendor"), { recursive: true, force: true });
  });

  it("rejects a non-positive --ttl-months", async () => {
    writeFileSync(
      join(work, "draft.json"),
      JSON.stringify({
        vendor: "v",
        application: "a",
        version: "1",
        badge_type: "free-sso-idp",
        status: "pending",
        digital_signature: "",
      }),
    );
    const r = await oac(
      ["sign", "draft.json", "--seed-b64", `@${seedPath}`, "--ttl-months", "0"],
      work,
    );
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/positive integer/);
  });
});
