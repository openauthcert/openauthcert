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

Fork the repository on GitHub, create a branch, and add one file at the canonical
path:

```
registry/badge-registry/<vendor>/<application>/<version>.json
```

Include the required fields from the [specification](/spec#fields) with
`status: "pending"` and an **empty** `digital_signature` (`""`) — applications are
unsigned by design; only the Initiative signs. Strongly recommended:

- `evidence_urls` — public docs, release notes or walkthroughs proving the claim;
- `checks` — live endpoints (OIDC discovery, SAML metadata, LDAP host, docs page) so
  the [nightly probe](/governance#staying-certified) can keep your certification honest.
  For cloud/SaaS products, reviewers will normally expect `checks` to be present;
  products without publicly probeable endpoints (e.g. on-prem-only LDAP) may omit
  them and then rely on the annual renewal review alone.

## 3. Add supporting evidence

Link public evidence in `evidence_urls`. Static artifacts (PDFs, captures) can be
attached to the application PR for reviewers.

## 4. Open a pull request

Open the PR from your fork. CI (`validate-badges`) immediately checks the schema and
the registry path. **A red check means the PR cannot merge** — the errors are listed
in the CI log; push fixes to your branch and it re-runs. Nothing is closed
automatically; abandoned applications are closed by maintainers after a while.

## 5. Review

Maintainers verify the evidence and discuss **in the PR's comment thread** — that's
the "discussion": public questions and answers right on your pull request. Update the
badge JSON based on findings.

## 6. Certification (signing)

On approval, a maintainer triggers the `sign-badge` workflow with your PR number.
GitHub Actions — using the Initiative's key, which never leaves the repository's
secret store — flips the badge to `certified`, stamps `issued_at` and
`expires_at` (+12 months), signs it, and opens an auto-merging PR that closes yours.
The site redeploys automatically; your badge appears in the [registry](/registry)
within minutes.

## Keeping your certification

- **Automatic renewal (badges with `checks`)** — if your badge declares live `checks`
  and its nightly probe record is clean, renewal needs **no action from anyone**: from
  30 days before expiry (and up to 30 days after, as a grace window) the weekly
  `renew-badges` workflow re-signs it for another 12 months, extending from the old
  expiry date. The probe has already re-verified the certified behaviour every night —
  that *is* the review.
- **Manual renewal (badges without `checks`)** — open a renewal PR (same process as
  applying) before expiry. Nothing the probe can vouch for means a human review each
  year.
- **If it expires anyway** — the badge displays as **expired** everywhere (registry,
  embedded SVG, `/verify`) until renewed; nothing is deleted, and renewal is the same
  process at any later date. Inside the 30-day grace window a clean probe record still
  renews it automatically.
- **Continuous compliance** — the nightly probe re-tests your `checks` endpoints. If
  the certified feature disappears or moves behind a paywall for **7 consecutive probe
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

**Dark page?** Every badge is also served as a white-background variant with a
hairline border: append `-white` to the image filename
(`…/VERSION-white.svg`), or set `data-variant="white"` on the widget `div`.
