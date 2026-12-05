---
title: FAQ
description: Frequently asked questions about OpenAuthCert — what certification means, what it costs, expiry, revocation, and the example badge.
---

# Frequently asked questions

## What does certification actually prove?

That at the time of review — and nightly since, where live `checks` are declared — the
certified product offered the claimed identity feature (LDAP, OIDC, SAML or SSO
generally) **in its free tier**, with public evidence, verified by the Initiative's
maintainers and sealed with an Ed25519 signature.

## What does it *not* prove?

It is not a security audit, not a code review, and not an endorsement of the product's
overall quality. It speaks only to the availability of open-identity features without
a paywall.

## What does it cost?

Nothing. Certification, renewal and the registry are free. The project is maintained
in the open under the Apache-2.0 license.

## Why do badges expire?

A point-in-time attestation decays: products change, tiers change. The signed
12-month `expires_at` forces a periodic re-review — exactly how TLS certificates stay
trustworthy. An expired badge isn't an accusation; it simply means "due for renewal".

## How does automatic revocation work?

If a certified badge declares live `checks` endpoints, a nightly probe re-tests them.
Seven **consecutive** failed runs (a full week) open a public revocation PR that re-signs the badge
as `revoked`. One blip never revokes anyone. Details in
[Governance](/governance#staying-certified).

## What's the `acme-cloud` badge in the registry?

A fictional, clearly-labeled **example** that documents the badge format end to end
(it is signed with the real key, so the [verify form](/verify) works on it). It is not
a real certification and its vendor does not exist.

## A certified product put SSO behind a paywall — what do I do?

Report it: open a [GitHub issue](https://github.com/openauthcert/openauthcert/issues)
or use the [contact form](/contact) with links. Maintainers verify and, if confirmed,
revoke — the vendor's embedded badge flips to *revoked* automatically.

## Can I verify a badge without trusting this website?

Yes — that's the point. Clone the repository, take the committed public key, and run
`oac verify` (or your own Ed25519 implementation against the
[documented canonicalization](/spec#canonicalization--signing)) fully offline.

## How do I get my product certified?

Start at [Apply for certification](/apply). The whole flow is a public pull request.
