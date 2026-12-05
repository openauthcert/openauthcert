# OpenAuthCert Badge Specification

- **`schema-v2.json`** — the current badge format (JSON Schema 2020-12, `$id https://openauthcert.org/schema/badge/v2`). Served by the website at `/schema/badge/v2`.
- **`archive/schema-v1.json`** — the retired v1 format, kept so the old `$id` keeps dereferencing. New badges must use v2.
- **`public.pem`** — the Initiative's Ed25519 public key (SPKI PEM). The single source of truth for verification: the website, the CLI, CI and the badge server all consume this file. The matching private seed (32 raw bytes, base64 — the `OAC_PRIVATE_KEY_B64` secret) is held only by the Initiative's maintainers.

## Who signs

Applicants **submit** badge payloads and evidence; the Initiative's **maintainers** review and sign with the Initiative key. Vendors never hold the signing key.

## Canonicalization (the signing contract)

A badge's signature covers the badge object with `digital_signature` removed, serialized as:

1. Object keys sorted recursively in UTF-16 code-unit order (`Array.prototype.sort`, **not** locale-dependent).
2. Arrays keep their order.
3. Standard `JSON.stringify` for primitives — raw UTF-8, no `\uXXXX` ASCII escaping.
4. Compact separators (no whitespace).
5. The resulting string encoded as UTF-8 bytes.

The same implementation (`@openauthcert/core` → `canonicalize`) runs in Node and the browser, so signatures verify identically in the CLI, the server, CI and the website's verify form.

## Keys

- Private: a raw 32-byte Ed25519 seed, base64-encoded. Node builds a key object by wrapping the seed in the fixed RFC 8410 PKCS8 prefix.
- Public: SPKI PEM (`public.pem`), importable by `node:crypto` and the Web Crypto API alike.

## Lifecycle

- `expires_at` is required and signed; a `certified` badge past it reads as **expired** without re-signing (like a TLS certificate). Default validity: **12 months**.
- Revocation is explicit: `status: "revoked"` + `revoked_at`, re-signed by the Initiative.
- A nightly probe re-tests each certified badge's `checks` endpoints; **7 consecutive failures** (a full week) open an automatic revocation PR.

Schema changes must preserve backward verification or bump the schema version.
