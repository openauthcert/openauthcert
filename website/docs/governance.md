---
title: Governance
description: How the OpenAuthCert Initiative reviews, signs, renews and revokes certifications — including the nightly compliance probe and the 7-strike automatic revocation.
---

# Governance

The **OpenAuthCert Initiative** is a vendor-neutral group of maintainers that stewards
badge issuance, renewal, revocation and evidence integrity. Everything happens in the
open: the registry is a public Git repository, and every lifecycle change is a signed,
reviewable commit.

## Badge status values

- `pending` — submitted for review; not yet approved or signed.
- `certified` — approved and signed by maintainers; evidence verified.
- `revoked` — certification withdrawn; requires `revoked_at` and a note.
- `denied` — application rejected; kept in history for transparency.

Additionally, a signed `certified` badge is displayed as **expired** once its
`expires_at` passes. Expiry is *computed*, not re-signed — exactly as a TLS
certificate lapses on its own.

## Review & approval flow

1. **Application** — the vendor opens a PR with the badge JSON and evidence
   ([apply](/apply)).
2. **Validation** — CI checks the registry path, the schema and, once present, the
   signature on every PR.
3. **Review** — maintainers verify the evidence and discuss publicly on the PR.
4. **Signing** — on approval, a maintainer triggers the `sign-badge` workflow, which
   signs the canonical payload with the Initiative's Ed25519 key inside GitHub
   Actions. The key lives only in the repository's secret store; it is never
   downloaded, and vendors never sign.
5. **Publication** — the signed badge lands on `main` through an auto-merging PR;
   the site and the registry redeploy automatically.

## Staying certified

Certification is an ongoing commitment, enforced by three mechanisms:

1. **Expiry/renewal** — every badge carries a signed `expires_at`, 12 months after
   issuance. For badges with declared `checks` and a clean probe record, renewal is
   **automatic**: the weekly `renew-badges` workflow re-signs them from 30 days before
   expiry up to a 30-day post-expiry grace window — the probe's nightly re-verification
   stands in for the annual review. Badges without `checks` renew through a fresh
   review PR.
2. **Nightly compliance probe** — a scheduled job re-tests each certified badge's
   declared `checks` endpoints (OIDC discovery, SAML metadata, LDAP reachability, docs
   paywall scan). Dated evidence is recorded publicly on the repository's
   `evidence-data` branch.
3. **Automatic revocation after 7 strikes** — a per-badge failure counter persists
   across runs. If a certified badge fails its checks on **seven consecutive probe
   runs**, the probe re-signs it as `revoked` and opens a public pull request that
   merges once CI passes. The 7-strike gate (a full week) gives a vendor ample time to fix an outage before it can revoke
   a legitimate certification.

## Revocation triggers

A badge may be revoked — automatically or by maintainer decision — when:

- the certified feature is removed or moved behind a paywall (caught by the probe);
- a security issue invalidates the reviewed behaviour;
- evidence turns out to be inaccurate or ceases to demonstrate the claim;
- the vendor fails to address critical findings within the agreed timeline;
- the certified version is end-of-life with no supported successor.

Revocations always carry `revoked_at` and a note. Revoked and expired entries stay in
the registry — the history is the point.

## Key custody

The Initiative's Ed25519 private seed exists only as a repository secret used by the
signing and revocation workflows, plus maintainers' offline custody. The public key
is committed at `specs/badge-spec/public.pem` and served at
<a href="/public_key.pem"><code>/public_key.pem</code></a>.

**Rotation never invalidates the registry.** Rotating the trust root is a routine,
one-click operation: after the new seed is stored as the repository secret, the
`rotate-key` workflow derives the matching public key and automatically **re-signs
every signed badge** in place — statuses and dates untouched — through a single
reviewable PR. Every rotation is recorded automatically in the public log
`specs/badge-spec/key-history.json` (rendered on the [trust](/trust) page), and the
retired key is archived under `specs/badge-spec/archive/`, so anyone can see whether
and when the trust root changed.

## Policy changes

Policy and specification changes are proposed as pull requests and discussed in
[GitHub issues](https://github.com/openauthcert/openauthcert/issues). Material
spec changes bump the schema version ([spec](/spec)).
