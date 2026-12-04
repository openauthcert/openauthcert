import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  privateKeyFromSeedB64,
  signBadge,
  type Badge,
} from "@openauthcert/core";
import { buildApp } from "./app.js";
import { TEST_SEED_B64, TEST_PUBLIC_KEY_PEM } from "./test-keys.js";

const ADMIN = "secret-admin-token";

function newApp(root: string, overrides: { adminToken?: string; seed?: string } = {}) {
  return buildApp({
    registryRoot: root,
    privateSeedB64: "seed" in overrides ? overrides.seed : TEST_SEED_B64,
    publicKeyPem: TEST_PUBLIC_KEY_PEM,
    adminToken: overrides.adminToken ?? ADMIN,
  });
}

const baseBadge = {
  vendor: "acme-cloud",
  application: "cloud-sso",
  version: "1.0.0",
  badge_type: "free-oidc-support",
  status: "certified",
  issued_at: "2026-12-01T12:00:00Z",
  expires_at: "2999-01-01T00:00:00Z",
};

describe("badge server", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-srv-"));
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("rejects /issue without or with a wrong admin token", async () => {
    const app = await newApp(root);
    const noToken = await app.inject({ method: "POST", url: "/issue", payload: baseBadge });
    expect(noToken.statusCode).toBe(401);
    const badToken = await app.inject({
      method: "POST",
      url: "/issue",
      headers: { authorization: "wrong" },
      payload: baseBadge,
    });
    expect(badToken.statusCode).toBe(401);
    await app.close();
  });

  it("returns 503 from /issue when no signing seed is configured", async () => {
    const app = await newApp(root, { seed: undefined });
    const res = await app.inject({
      method: "POST",
      url: "/issue",
      headers: { authorization: ADMIN },
      payload: baseBadge,
    });
    expect(res.statusCode).toBe(503);
    await app.close();
  });

  it("issues, lists, reads and verifies a badge", async () => {
    const app = await newApp(root);
    const issue = await app.inject({
      method: "POST",
      url: "/issue",
      headers: { authorization: ADMIN },
      payload: baseBadge,
    });
    expect(issue.statusCode).toBe(201);

    const list = await app.inject({ method: "GET", url: "/badges" });
    const body = list.json() as { count: number; items: (Badge & { effective: string })[] };
    expect(body.count).toBe(1);
    expect(body.items[0]!.effective).toBe("certified");

    const one = await app.inject({
      method: "GET",
      url: "/badges/acme-cloud/cloud-sso/1.0.0",
    });
    expect(one.statusCode).toBe(200);

    const { effective: _e, ...issued } = one.json() as Badge & { effective: string };
    const verify = await app.inject({ method: "POST", url: "/verify", payload: issued });
    const vbody = verify.json() as { valid: boolean; status: string; current: boolean };
    expect(vbody).toMatchObject({ valid: true, status: "certified", current: true });
    await app.close();
  });

  it("defaults issued_at and expires_at on /issue when omitted", async () => {
    const app = await newApp(root);
    const { issued_at, expires_at, ...withoutDates } = baseBadge;
    void issued_at;
    void expires_at;
    await app.inject({
      method: "POST",
      url: "/issue",
      headers: { authorization: ADMIN },
      payload: withoutDates,
    });
    const list = await app.inject({ method: "GET", url: "/badges" });
    const issued = (list.json() as { items: Badge[] }).items[0]!;
    expect(issued.issued_at).toBeTruthy();
    expect(Date.parse(issued.expires_at)).toBeGreaterThan(Date.parse(issued.issued_at));
    await app.close();
  });

  it("rejects issuing with a non-issuable status", async () => {
    const app = await newApp(root);
    const res = await app.inject({
      method: "POST",
      url: "/issue",
      headers: { authorization: ADMIN },
      payload: { ...baseBadge, status: "revoked" },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it("revokes a badge, sets revoked_at, and the result still verifies", async () => {
    const app = await newApp(root);
    await app.inject({
      method: "POST",
      url: "/issue",
      headers: { authorization: ADMIN },
      payload: baseBadge,
    });
    const revoke = await app.inject({
      method: "POST",
      url: "/revoke/acme-cloud/cloud-sso/1.0.0",
      headers: { authorization: ADMIN },
    });
    expect(revoke.json()).toEqual({ ok: true });

    const list = await app.inject({ method: "GET", url: "/badges/acme-cloud/cloud-sso" });
    const items = (list.json() as { items: (Badge & { effective: string })[] }).items;
    expect(items[0]!.status).toBe("revoked");
    expect(items[0]!.revoked_at).toBeTruthy();
    expect(items[0]!.effective).toBe("revoked");

    const { effective: _e, ...revoked } = items[0]!;
    const verify = await app.inject({ method: "POST", url: "/verify", payload: revoked });
    const vbody = verify.json() as { valid: boolean; status: string; current: boolean };
    expect(vbody).toMatchObject({ valid: true, status: "revoked", current: false });
    await app.close();
  });

  it("verifies a CLI-signed badge (cross-surface) and flags expiry", async () => {
    const priv = privateKeyFromSeedB64(TEST_SEED_B64);
    const expired: Badge = {
      ...baseBadge,
      expires_at: "2020-01-01T00:00:00Z",
      digital_signature: "",
    } as Badge;
    expired.digital_signature = signBadge(expired, priv);

    const app = await newApp(root);
    const verify = await app.inject({ method: "POST", url: "/verify", payload: expired });
    const vbody = verify.json() as { valid: boolean; status: string; current: boolean };
    expect(vbody).toMatchObject({ valid: true, status: "expired", current: false });
    await app.close();
  });

  it("blocks path traversal in route params", async () => {
    const app = await newApp(root);
    const res = await app.inject({
      method: "GET",
      url: "/badges/..%2f..%2fetc/passwd/x",
    });
    // The segment guard rejects it — never a file read outside the root.
    expect([400, 404, 500]).toContain(res.statusCode);
    await app.close();
  });

  it("rate-limits the admin route", async () => {
    const app = await newApp(root);
    let limited = false;
    for (let i = 0; i < 25; i += 1) {
      const res = await app.inject({
        method: "POST",
        url: "/issue",
        headers: { authorization: "wrong" },
        payload: baseBadge,
      });
      if (res.statusCode === 429) {
        limited = true;
        break;
      }
    }
    expect(limited).toBe(true);
    await app.close();
  });
});
