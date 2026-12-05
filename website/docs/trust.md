---
title: Trust model
description: What an OpenAuthCert signature proves, what it doesn't, and how authenticity and freshness are verified across the CLI, CI, the badge server and the browser.
---

# Trust model

OpenAuthCert badges are portable proof objects: vendors embed them, customers verify
them offline, and the community audits every change in the public registry.

## Signature model

- Badges are signed with **Ed25519** by the Initiative (never by vendors).
- The signed payload is the badge with `digital_signature` removed, canonicalized with
  recursively sorted keys, preserved array order, compact separators and raw UTF-8 —
  the exact algorithm is in the [specification](/spec#canonicalization--signing).
- The public key is published at
  <a href="/public_key.pem" download><code>/public_key.pem</code></a> and committed in
  the repository (`specs/badge-spec/public.pem`) — one source of truth.
- The signed payload includes `expires_at`, so every badge is **intrinsically
  time-bounded**: it lapses to *expired* on its own, like a TLS certificate.
- The same canonicalization implementation runs in the CLI, CI, the badge server and
  this site's [verify form](/verify), so signatures verify identically everywhere.

## Authenticity vs freshness

A valid signature proves a badge is *authentic and untampered* — not that it is
*still current*. Always check the lifecycle too:

- **Expired** — past `expires_at`; the vendor must renew.
- **Revoked** — explicitly withdrawn ([governance](/governance#revocation-triggers)).

The [verify form](/verify), the badge server's `/verify` endpoint and the embeddable
status badge all surface lifecycle status, not just signature validity. Treat a frozen
"certified" screenshot on a vendor page with suspicion — the live SVG from
`openauthcert.org/badges/…` cannot lie about status.

## Verifying on the command line

```bash
node packages/cli/dist/cli.js verify \
  registry/badge-registry/acme-cloud/cloud-sso/1.0.0.json \
  --pub specs/badge-spec/public.pem
```

Or validate the entire registry (path consistency + schema + every signature):

```bash
node packages/cli/dist/cli.js validate --pub specs/badge-spec/public.pem
```

## Embedding badges with JSON-LD

Vendors can reference their badge from structured data. Point `contentUrl` at the raw
signed JSON in the repository — the canonical, verifiable artifact:

```json
{
  "@context": "https://schema.org",
  "@type": "CreativeWork",
  "name": "OpenAuthCert badge",
  "url": "https://openauthcert.org/registry?vendor=acme-cloud&app=cloud-sso",
  "identifier": {
    "@type": "PropertyValue",
    "name": "OpenAuthCert",
    "value": "acme-cloud/cloud-sso/1.0.0"
  },
  "subjectOf": {
    "@type": "Dataset",
    "name": "Badge payload",
    "distribution": {
      "@type": "DataDownload",
      "encodingFormat": "application/json",
      "contentUrl": "https://raw.githubusercontent.com/openauthcert/openauthcert/main/registry/badge-registry/acme-cloud/cloud-sso/1.0.0.json"
    }
  }
}
```

Key rotations are routine: the `rotate-key` workflow re-signs the whole registry
automatically, so a rotation never leaves valid certifications unverifiable.

## Trust root history

- **2026-12 — v2 launch.** The Ed25519 trust root was rotated with the v2 relaunch of
  the project. Badges signed before this date are no longer verifiable; none were real
  certifications (the registry held only the documentation example).
