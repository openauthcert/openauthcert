---
title: Badge specification
description: The OpenAuthCert badge format — fields, badge types, canonicalization, signing model and lifecycle. Schema v2.
---

# Badge specification (v2)

A badge is a single JSON document, signed by the Initiative, that certifies one
`vendor / application / version` offers a specific piece of **free, paywall-free
open-identity support**. The machine-readable schema is published at
<a href="/schema/badge/v2"><code>/schema/badge/v2</code></a>
(JSON Schema 2020-12). The retired v1 schema remains available at
<a href="/schema/badge/v1"><code>/schema/badge/v1</code></a>.

## Badge types

| `badge_type` | Certifies | Typical evidence |
|---|---|---|
| `free-sso-idp` | Single sign-on against an external IdP (any open standard) works in the free tier | Docs + a working setup against a reference IdP |
| `free-ldap-support` | LDAP/LDAPS directory binding in the free tier | Docs + connection walkthrough |
| `free-oidc-support` | OpenID Connect (RP) in the free tier | Docs + a reachable, unauthenticated discovery document |
| `free-saml-support` | SAML 2.0 (SP) in the free tier | Docs + SP metadata |
| `multi-idp-ready` | Two or more of the above standards in the free tier | The combined evidence |

## Fields

| Field | Required | Meaning |
|---|---|---|
| `id` | — | Stable external reference (lowercase UUID v4). Signed like every field. |
| `vendor` | ✔ | Vendor identifier; must equal the registry path segment. |
| `application` | ✔ | Product identifier; must equal the registry path segment. |
| `version` | ✔ | Certified release; must equal the registry file name. |
| `badge_type` | ✔ | One of the table above. |
| `status` | ✔ | `certified` · `pending` · `revoked` · `denied`. |
| `issued_at` | ✔ | RFC 3339 instant of issuance. |
| `expires_at` | ✔ | Certification lapses after this instant (default window: **12 months**). |
| `revoked_at` | when revoked | Required if and only if `status` is `revoked`. |
| `evidence_urls` | — | Public evidence supporting the claim. |
| `checks` | — | Live endpoints for the [nightly probe](/governance#staying-certified): `oidc_discovery`, `saml_metadata`, `ldap` (`host[:port]`), `docs`. Omit for products without publicly probeable endpoints. |
| `notes` | — | Reviewer or lifecycle notes. |
| `digital_signature` | ✔ | Base64 Ed25519 signature over the canonical payload. Empty (`""`) is allowed only while `pending`/`denied`; the Initiative sets it at signing. |

## Canonicalization & signing

The signature covers the badge **with `digital_signature` removed**, serialized as:

1. object keys sorted recursively in UTF-16 code-unit order,
2. arrays kept in their original order,
3. standard JSON primitives — raw UTF-8, no `\uXXXX` ASCII escaping,
4. compact separators (no whitespace),
5. encoded as UTF-8 bytes, then signed with **Ed25519**.

The same implementation runs in the CLI, the CI validator, the badge server and this
site's [verify form](/verify), so a signature verifies identically everywhere.

**Who signs: the Initiative.** Applicants submit badge payloads and evidence;
maintainers review and sign with the Initiative's key after approval. Vendors never
hold the signing key — see [Governance](/governance).

## Lifecycle

- **Expiry is intrinsic** (like a TLS certificate): a `certified` badge past its
  `expires_at` is treated as **expired** by every verifier, with no re-signing.
  Renewal is automatic for badges whose declared `checks` carry a clean nightly-probe
  record, and a fresh review for the rest ([apply](/apply#keeping-your-certification)).
- **Revocation is explicit**: the Initiative re-signs the badge with
  `status: "revoked"` + `revoked_at`, manually or automatically after
  **7 consecutive** nightly probe failures (a full week).

## Registry layout

Badges live in the public repository at:

```
registry/badge-registry/<vendor>/<application>/<version>.json
```

CI rejects any badge whose path does not match its own `vendor` / `application` /
`version` fields, whose schema is invalid, or whose signature does not verify.
