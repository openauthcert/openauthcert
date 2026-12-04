---
layout: home
description: OpenAuthCert certifies that software products offer free, paywall-free open-identity support — LDAP, OIDC, SAML — with Ed25519-signed, publicly verifiable badges.

hero:
  name: OpenAuthCert
  text: Free & open SSO, certified.
  tagline: Signed, verifiable certifications that identity essentials — LDAP, OIDC, SAML — stay free and out from behind enterprise paywalls.
  image:
    src: /favicon.svg
    alt: OpenAuthCert mark
  actions:
    - theme: brand
      text: Browse the registry
      link: /registry
    - theme: alt
      text: Verify a badge
      link: /verify
    - theme: alt
      text: Apply for certification
      link: /apply

features:
  - icon: ✍️
    title: Signed & offline-verifiable
    details: Every badge is an Ed25519-signed JSON document. Verify it in your browser, in CI, or fully offline against the Initiative's public key.
  - icon: 🔓
    title: The free-SSO guarantee
    details: Certification attests that single sign-on essentials ship in the product's free tier — no "SSO tax", no enterprise-only paywall.
  - icon: 📡
    title: Continuously re-checked
    details: A nightly probe re-tests certified endpoints. Three consecutive failures trigger automatic revocation — badges can't quietly go stale.
  - icon: 🏛️
    title: Open governance
    details: The registry is a public Git repository. Every issuance, renewal and revocation is a reviewable, signed commit.
---

<script setup>
import { getAllBadges } from './.vitepress/registry'
import BadgeCard from './.vitepress/theme/components/BadgeCard.vue'
const latest = getAllBadges()
  .sort((a, b) => new Date(b.issued_at) - new Date(a.issued_at))
  .slice(0, 3)
</script>

## How it works

1. **A vendor applies** with evidence that LDAP, OIDC or SAML support is available in the product's free tier → [application process](/apply).
2. **Maintainers review and sign.** Approved badges are signed with the Initiative's Ed25519 key and merged into the [public registry](/registry).
3. **Everyone can verify.** Badges carry a 12-month validity window, are [verifiable anywhere](/verify), and are re-probed nightly — expiry and revocation are visible instantly, including on badges embedded on vendor sites.

## Latest registry entries

<div class="home-latest">
  <BadgeCard v-for="b in latest" :key="b.slug" :badge="b" />
</div>

## Show a live badge on your site

Certified vendors can embed a status badge that updates itself — it flips to *expired* or *revoked* automatically, and clicking it opens the vendor's registry entry:

```html
<div data-openauthcert
     data-vendor="acme-cloud"
     data-application="cloud-sso"
     data-version="1.0.0"></div>
<script src="https://openauthcert.org/embed.js" async></script>
```

No cookies, no tracking — the widget only loads the badge image. Details on the [apply page](/apply#show-your-badge).

<style>
.home-latest {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  margin: 1rem 0 2rem;
}
</style>
