/** Fastify application factory for the OpenAuthCert badge server. */
import { timingSafeEqual } from "node:crypto";
import Fastify, { type FastifyInstance } from "fastify";
import rateLimit from "@fastify/rate-limit";
import {
  privateKeyFromSeedB64,
  publicKeyFromPem,
  signBadge,
  verifyBadge,
  schemaErrors,
  addMonthsIso,
  effectiveStatus,
  nowIso,
  DEFAULT_VALIDITY_MONTHS,
  type Badge,
} from "@openauthcert/core";
import { RegistryStore } from "./store.js";

export interface AppOptions {
  registryRoot: string;
  privateSeedB64?: string;
  publicKeyPem: string;
  adminToken?: string;
}

function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function httpError(message: string, statusCode: number): Error {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

/**
 * Build the badge server.
 * - Global rate limit 120/min; admin routes 20/min (DoS hardening: the badge
 *   routes read the filesystem).
 * - `POST /issue` and `POST /revoke/...` require the admin bearer token
 *   (constant-time compare) and a configured signing seed (503 otherwise).
 * - `POST /verify` reports signature validity AND lifecycle status.
 */
export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  await app.register(rateLimit, {
    global: true,
    max: 120,
    timeWindow: "1 minute",
  });

  const store = new RegistryStore(opts.registryRoot);
  const pub = publicKeyFromPem(opts.publicKeyPem);
  const priv = opts.privateSeedB64
    ? privateKeyFromSeedB64(opts.privateSeedB64)
    : null;

  const requireAdmin = (auth: string | undefined): void => {
    if (!opts.adminToken || !auth || !constantTimeEqual(auth, opts.adminToken)) {
      throw httpError("unauthorized", 401);
    }
  };

  const requireSigning = (): NonNullable<typeof priv> => {
    if (!priv) throw httpError("signing key not configured", 503);
    return priv;
  };

  const readLimit = { config: { rateLimit: { max: 120, timeWindow: "1 minute" } } };
  const adminLimit = { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } };

  app.get("/healthz", async () => ({ ok: true }));

  app.get("/badges", readLimit, async () => {
    const items = store.listAll().map((b) => ({ ...b, effective: effectiveStatus(b) }));
    return { count: items.length, items };
  });

  app.get<{ Params: { vendor: string; application: string } }>(
    "/badges/:vendor/:application",
    readLimit,
    async (req) => {
      const { vendor, application } = req.params;
      const items = store
        .listApp(vendor, application)
        .map((b) => ({ ...b, effective: effectiveStatus(b) }));
      return { count: items.length, items };
    },
  );

  app.get<{ Params: { vendor: string; application: string; version: string } }>(
    "/badges/:vendor/:application/:version",
    readLimit,
    async (req, reply) => {
      const { vendor, application, version } = req.params;
      const badge = store.read(vendor, application, version);
      if (!badge) return reply.code(404).send({ error: "not found" });
      return { ...badge, effective: effectiveStatus(badge) };
    },
  );

  app.post<{ Body: Badge }>("/issue", adminLimit, async (req, reply) => {
    requireAdmin(req.headers.authorization);
    const signingKey = requireSigning();
    const badge = { ...req.body } as Badge;
    if (badge.status !== "certified" && badge.status !== "pending") {
      return reply
        .code(400)
        .send({ error: "status must be 'certified' or 'pending' on issue" });
    }
    if (!badge.issued_at) badge.issued_at = nowIso();
    if (!badge.expires_at) {
      badge.expires_at = addMonthsIso(badge.issued_at, DEFAULT_VALIDITY_MONTHS);
    }
    badge.digital_signature = "";
    const errors = schemaErrors({ ...badge, digital_signature: "AA==" });
    if (errors.length) {
      return reply.code(400).send({ error: "schema", details: errors });
    }
    badge.digital_signature = signBadge(badge, signingKey);
    const path = store.write(badge);
    return reply.code(201).send({ ok: true, path });
  });

  app.post<{ Params: { vendor: string; application: string; version: string } }>(
    "/revoke/:vendor/:application/:version",
    adminLimit,
    async (req, reply) => {
      requireAdmin(req.headers.authorization);
      const signingKey = requireSigning();
      const { vendor, application, version } = req.params;
      const badge = store.read(vendor, application, version);
      if (!badge) return reply.code(404).send({ error: "not found" });
      badge.status = "revoked";
      badge.revoked_at = nowIso();
      badge.digital_signature = signBadge(badge, signingKey);
      store.write(badge);
      return { ok: true };
    },
  );

  app.post<{ Body: Badge }>("/verify", readLimit, async (req) => {
    const signatureValid = verifyBadge(req.body, pub);
    const status = effectiveStatus(req.body);
    // A badge is only "good" if the signature holds AND it currently certifies.
    return {
      valid: signatureValid,
      status,
      current: signatureValid && status === "certified",
      expires_at: req.body.expires_at,
    };
  });

  return app;
}
