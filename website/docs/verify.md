---
title: Verify a badge
description: Verify any OpenAuthCert badge's Ed25519 signature and lifecycle status directly in your browser — nothing is uploaded anywhere.
---

<script setup lang="ts">
import VerifyForm from './.vitepress/theme/components/VerifyForm.vue'
</script>

# Verify a badge

Paste a badge JSON document to check its **Ed25519 signature** and its **lifecycle
status** (certified / expired / revoked). Verification runs entirely in your browser
with the Web Crypto API — no data leaves this page.

## Verify now

<VerifyForm />

::: tip Public key
Verification uses the Initiative's public key, published at
<a href="/public_key.pem" download><code>/public_key.pem</code></a>. Pin it in your own
pipelines for automated checks.
:::

::: details Sample badge JSON (the registry's example entry — paste it above)
```json
{
  "id": "c18e1c51-2f90-43aa-a4b9-b80700da1aa4",
  "vendor": "acme-cloud",
  "application": "cloud-sso",
  "version": "1.0.0",
  "badge_type": "free-oidc-support",
  "status": "certified",
  "issued_at": "2026-12-04T12:00:00Z",
  "expires_at": "2027-12-04T12:00:00Z",
  "evidence_urls": [
    "https://openauthcert.org/spec"
  ],
  "notes": "Example badge used in documentation. acme-cloud is a fictional vendor (.test domains per RFC 6761); this entry demonstrates the format and is not a real certification.",
  "digital_signature": "d/KNLA6mbkJuqccuYiYNQT6vipAuJ8IGSkoNVgh3xL8DvJDkXsrnJSCC3kl26fjCSIIyvuHeDPJ+GcDfWwQ2DA=="
}
```
:::

## How verification works

1. The badge JSON is parsed and the `digital_signature` field is set aside.
2. The remaining payload is **canonicalized**: keys recursively sorted (code-unit
   order), arrays kept in order, compact separators, raw UTF-8.
3. The Initiative's public key is imported via the Web Crypto API.
4. The Ed25519 signature is checked against the canonical bytes.
5. If the signature holds, the **lifecycle** is evaluated too: a certified badge past
   its `expires_at` reports as *expired*; a revoked badge reports as *revoked*.

A valid signature proves authenticity — the lifecycle check proves it's *still current*.
Both matter; see the [trust model](/trust).

## Verify from the command line

```bash
# From a checkout of the registry repository:
pnpm install && pnpm build
node packages/cli/dist/cli.js verify \
  registry/badge-registry/acme-cloud/cloud-sso/1.0.0.json \
  --pub specs/badge-spec/public.pem
```

If a result surprises you, compare the badge against its [registry entry](/registry) —
the repository is the source of truth.
