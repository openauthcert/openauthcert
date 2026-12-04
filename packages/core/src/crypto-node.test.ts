import { describe, it, expect } from "vitest";
import { webcrypto } from "node:crypto";
import {
  generateKeyPair,
  privateKeyFromSeedB64,
  publicKeyFromPem,
  publicPemFromPrivate,
  signBadge,
  verifyBadge,
} from "./crypto-node.js";
import { canonicalBytesInput } from "./canonicalize.js";
import type { Badge } from "./types.js";

const sampleBadge: Badge = {
  vendor: "acme-cloud",
  application: "cloud-sso",
  version: "1.0.0",
  badge_type: "free-oidc-support",
  status: "certified",
  issued_at: "2026-12-01T12:00:00Z",
  expires_at: "2027-12-01T12:00:00Z",
  evidence_urls: ["https://example.org/docs/oidc"],
  notes: "Exemple — Zürich région",
  digital_signature: "",
};

describe("Ed25519 sign/verify", () => {
  it("round-trips with a generated keypair via raw seed", () => {
    const { seedB64, publicKeyPem } = generateKeyPair();
    const priv = privateKeyFromSeedB64(seedB64);
    const pub = publicKeyFromPem(publicKeyPem);

    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, priv);
    expect(verifyBadge(badge, pub)).toBe(true);
  });

  it("verification is key-order insensitive", () => {
    const { seedB64, publicKeyPem } = generateKeyPair();
    const priv = privateKeyFromSeedB64(seedB64);
    const pub = publicKeyFromPem(publicKeyPem);

    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, priv);

    // Same fields, different insertion order.
    const reordered = Object.fromEntries(Object.entries(badge).reverse());
    expect(verifyBadge(reordered, pub)).toBe(true);
  });

  it("public key derived from seed matches the generated PEM", () => {
    const { seedB64, publicKeyPem } = generateKeyPair();
    const derived = publicPemFromPrivate(privateKeyFromSeedB64(seedB64));
    expect(derived.trim()).toBe(publicKeyPem.trim());
  });

  it("rejects a tampered badge", () => {
    const { seedB64, publicKeyPem } = generateKeyPair();
    const priv = privateKeyFromSeedB64(seedB64);
    const pub = publicKeyFromPem(publicKeyPem);

    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, priv);
    badge.notes = "tampered";
    expect(verifyBadge(badge, pub)).toBe(false);
  });

  it("rejects the wrong key and empty signatures", () => {
    const a = generateKeyPair();
    const b = generateKeyPair();
    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, privateKeyFromSeedB64(a.seedB64));
    expect(verifyBadge(badge, publicKeyFromPem(b.publicKeyPem))).toBe(false);
    expect(
      verifyBadge({ ...badge, digital_signature: "" }, publicKeyFromPem(a.publicKeyPem)),
    ).toBe(false);
  });

  it("rejects a seed of the wrong length", () => {
    expect(() => privateKeyFromSeedB64(Buffer.alloc(16).toString("base64"))).toThrow(
      /32-byte/,
    );
  });

  it("verifies a Node-signed badge with Web Crypto (browser parity)", async () => {
    // Proves the browser VerifyForm path (subtle.verify over the same canonical
    // bytes and SPKI PEM) accepts signatures produced by the Node signer.
    const { seedB64, publicKeyPem } = generateKeyPair();
    const priv = privateKeyFromSeedB64(seedB64);

    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, priv);

    const spkiDer = pemToDer(publicKeyPem);
    const key = await webcrypto.subtle.importKey(
      "spki",
      spkiDer,
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const message = new TextEncoder().encode(canonicalBytesInput(badge));
    const signature = Uint8Array.from(Buffer.from(badge.digital_signature, "base64"));

    const ok = await webcrypto.subtle.verify("Ed25519", key, signature, message);
    expect(ok).toBe(true);
  });
});

function pemToDer(pem: string): Uint8Array {
  const body = pem
    .replace(/-----BEGIN [^-]+-----/, "")
    .replace(/-----END [^-]+-----/, "")
    .replace(/\s+/g, "");
  return Uint8Array.from(Buffer.from(body, "base64"));
}
