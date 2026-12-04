import { describe, it, expect, beforeEach, afterEach } from "vitest";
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
import {
  probeBadge,
  updateState,
  runProbe,
  type Fetcher,
  type TcpProbe,
  type ProbeState,
  type BadgeProbeResult,
} from "./probe.js";
import type { Badge } from "@openauthcert/core";

function badge(checks: Badge["checks"]): Badge {
  return {
    vendor: "acme-cloud",
    application: "cloud-sso",
    version: "1.0.0",
    badge_type: "free-oidc-support",
    status: "certified",
    issued_at: "2026-12-01T00:00:00Z",
    expires_at: "2099-01-01T00:00:00Z",
    checks,
    digital_signature: "AA==",
  };
}

const okFetcher: Fetcher = async (url) => {
  if (url.includes("openid-configuration")) {
    return { status: 200, text: '{"issuer":"x","authorization_endpoint":"y"}' };
  }
  if (url.includes("saml")) {
    return { status: 200, text: "<EntityDescriptor/>" };
  }
  return { status: 200, text: "free and open docs" };
};
const tcpOk: TcpProbe = async () => true;

describe("probeBadge", () => {
  it("passes when all declared checks succeed", async () => {
    const r = await probeBadge(
      badge({
        oidc_discovery: "https://x/.well-known/openid-configuration",
        saml_metadata: "https://x/saml/metadata",
        ldap: "ldap.example.org:636",
        docs: "https://x/docs",
      }),
      { fetcher: okFetcher, tcp: tcpOk },
    );
    expect(r.result).toBe("pass");
    expect(r.checks.map((c) => c.name).sort()).toEqual(["docs", "ldap", "oidc", "saml"]);
  });

  it("skips when no checks are declared", async () => {
    const r = await probeBadge(badge(undefined), { fetcher: okFetcher });
    expect(r.result).toBe("skip");
    expect(r.checks).toHaveLength(0);
  });

  it("fails on a non-200 oidc discovery", async () => {
    const r = await probeBadge(
      badge({ oidc_discovery: "https://x/.well-known/openid-configuration" }),
      { fetcher: async () => ({ status: 404, text: "" }) },
    );
    expect(r.result).toBe("fail");
  });

  it("fails when docs show paywall language", async () => {
    const r = await probeBadge(badge({ docs: "https://x/docs" }), {
      fetcher: async () => ({ status: 200, text: "Please upgrade to the Enterprise plan" }),
    });
    expect(r.result).toBe("fail");
    expect(r.checks[0]!.detail).toMatch(/paywall/i);
  });

  it("fails (without throwing) on a network error or bad ldap target", async () => {
    const r1 = await probeBadge(badge({ docs: "https://x/docs" }), {
      fetcher: async () => {
        throw new Error("ECONNREFUSED");
      },
    });
    expect(r1.result).toBe("fail");

    const r2 = await probeBadge(badge({ ldap: "host:99999" }), { tcp: tcpOk });
    expect(r2.result).toBe("fail");
    expect(r2.checks[0]!.detail).toMatch(/invalid ldap/);
  });
});

describe("updateState", () => {
  const result = (res: BadgeProbeResult["result"]): BadgeProbeResult => ({
    slug: "acme-cloud/cloud-sso/1.0.0",
    vendor: "acme-cloud",
    application: "cloud-sso",
    version: "1.0.0",
    timestamp: "2026-12-01T00:00:00Z",
    checks: [],
    result: res,
  });

  it("increments on consecutive failures and resets on pass", () => {
    const state: ProbeState = {};
    expect(updateState(state, result("fail")).consecutiveFailures).toBe(1);
    expect(updateState(state, result("fail")).consecutiveFailures).toBe(2);
    expect(updateState(state, result("fail")).consecutiveFailures).toBe(3);
    expect(updateState(state, result("pass")).consecutiveFailures).toBe(0);
  });

  it("treats skip as a reset (not a failure)", () => {
    const state: ProbeState = {
      "acme-cloud/cloud-sso/1.0.0": {
        consecutiveFailures: 2,
        lastResult: "fail",
        lastChecked: "",
      },
    };
    expect(updateState(state, result("skip")).consecutiveFailures).toBe(0);
  });
});

describe("runProbe (threshold crossing, shared state across runs)", () => {
  let root: string;
  let out: string;
  let statePath: string;

  const failingFetcher: Fetcher = async () => ({ status: 500, text: "" });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-probe-"));
    out = join(root, "evidence");
    statePath = join(out, "probe-state.json");
    const dir = join(root, "reg", "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "1.0.0.json"),
      JSON.stringify(badge({ docs: "https://dead.example.org/docs" })),
    );
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const run = () =>
    runProbe({
      registry: join(root, "reg"),
      out,
      statePath,
      threshold: 3,
      deps: { fetcher: failingFetcher },
    });

  it("enqueues revocation only on the run that crosses the threshold", async () => {
    const r1 = await run();
    expect(r1.toRevoke).toEqual([]);
    const r2 = await run();
    expect(r2.toRevoke).toEqual([]);
    const r3 = await run();
    expect(r3.toRevoke).toEqual(["acme-cloud/cloud-sso/1.0.0"]);
    // Run 4: already past the threshold — must NOT re-enqueue (idempotence).
    const r4 = await run();
    expect(r4.toRevoke).toEqual([]);
    expect(r4.state["acme-cloud/cloud-sso/1.0.0"]!.consecutiveFailures).toBe(4);
  });

  it("a pass resets the counter before the threshold", async () => {
    await run();
    await run();
    const pass = await runProbe({
      registry: join(root, "reg"),
      out,
      statePath,
      threshold: 3,
      deps: { fetcher: okFetcher },
    });
    expect(pass.toRevoke).toEqual([]);
    expect(pass.state["acme-cloud/cloud-sso/1.0.0"]!.consecutiveFailures).toBe(0);
    const r3 = await run();
    expect(r3.toRevoke).toEqual([]);
  });

  it("writes dated evidence and persists state", async () => {
    await run();
    expect(existsSync(statePath)).toBe(true);
    const state = JSON.parse(readFileSync(statePath, "utf8")) as ProbeState;
    expect(state["acme-cloud/cloud-sso/1.0.0"]!.lastResult).toBe("fail");
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    expect(
      existsSync(join(out, "acme-cloud", "cloud-sso", "1.0.0", day, "summary.json")),
    ).toBe(true);
  });

  it("does not probe expired or revoked badges", async () => {
    const dir = join(root, "reg", "old-vendor", "old-app");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "1.json"),
      JSON.stringify({
        ...badge({ docs: "https://dead.example.org" }),
        vendor: "old-vendor",
        application: "old-app",
        version: "1",
        expires_at: "2020-01-01T00:00:00Z",
      }),
    );
    const r = await run();
    expect(r.results.map((x) => x.slug)).toEqual(["acme-cloud/cloud-sso/1.0.0"]);
  });
});
