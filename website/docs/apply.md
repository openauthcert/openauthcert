---
title: Apply for certification
description: How to apply for an OpenAuthCert badge — criteria, evidence, review, signing, and how to keep your certification current.
---

# Apply for an OpenAuthCert badge

Certification is free. The whole process happens in the open, through the public
repository, so other vendors and deployers can learn from every review.

## 1. Confirm you meet the criteria

Pick the [badge type](/spec#badge-types) you are claiming and make sure the feature is
available **in your product's free tier** — not trialware, not seat-limited to
uselessness, not behind an "enterprise" paywall.

## 2. Prepare the badge JSON

Create a file at the canonical path:

```
registry/badge-registry/<vendor>/<application>/<version>.json
```

Include the required fields from the [specification](/spec#fields) with
`status: "pending"` and an empty `digital_signature`. Strongly recommended:

- `evidence_urls` — public docs, release notes or walkthroughs proving the claim;
- `checks` — live endpoints (OIDC discovery, SAML metadata, LDAP host, docs page) so
  the [nightly probe](/governance#staying-certified) can keep your certification honest.
  Products without publicly probeable endpoints (e.g. on-prem-only LDAP) may omit
  `checks`; they then rely on the annual renewal review alone.

## 3. Add supporting evidence

Link public evidence in `evidence_urls`. Static artifacts (PDFs, captures) can be
attached to the application PR for reviewers.

## 4. Open a pull request

Fork the repository, add your badge JSON on a branch, and open a PR. CI immediately
validates the schema, the registry path and (once signed) the signature.

## 5. Review

Maintainers verify the evidence, may ask questions on the PR, and can run
interoperability tests. Update the badge JSON based on findings.

## 6. Signing & merge

On approval, a maintainer signs the payload with the Initiative key (setting
`status: "certified"`, `issued_at`, and `expires_at` = issued + 12 months) and merges.
The site redeploys automatically; your badge appears in the [registry](/registry)
within minutes.

## Keeping your certification

- **Renewal** — certification lapses 12 months after issuance (`expires_at`). Open a
  renewal PR (same process, new version or refreshed dates) before it expires; expired
  badges display as **expired** everywhere until renewed.
- **Continuous compliance** — the nightly probe re-tests your `checks` endpoints. If
  the certified feature disappears or moves behind a paywall for **3 consecutive probe
  runs**, the badge is automatically re-signed as **revoked** via a public PR.

## Show your badge

Every registry entry has an **Embed this badge** panel with copy-paste snippets. All
variants render the live status image — it flips to *expired* or *revoked* on its own,
so a stale "certified" graphic can never linger on your site:

- **Markdown / HTML image**, linking to your registry entry:

  ```html
  <a href="https://openauthcert.org/registry?vendor=VENDOR&app=APPLICATION"><img
    src="https://openauthcert.org/badges/VENDOR/APPLICATION/VERSION.svg"
    alt="OpenAuthCert status"></a>
  ```

- **Clickable JS widget** — a placeholder plus one script tag; clicking the badge opens
  your entry in the registry:

  ```html
  <div data-openauthcert
       data-vendor="VENDOR"
       data-application="APPLICATION"
       data-version="VERSION"></div>
  <script src="https://openauthcert.org/embed.js" async></script>
  ```

The widget sets no cookies, does no tracking, and makes no network calls beyond
loading the badge image.
