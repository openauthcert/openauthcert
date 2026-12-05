<script setup lang="ts">
import { GITHUB_REPO_URL } from '../site-config'
const year = new Date().getFullYear()
</script>

<template>
  <footer class="oac-footer">
    <div class="oac-footer__inner">
      <div class="oac-footer__col oac-footer__brand">
        <p class="oac-footer__logo">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <strong>OpenAuthCert</strong>
        </p>
        <p class="oac-footer__tag">
          Signed, verifiable certifications for free &amp; open SSO — LDAP, OIDC, SAML.
        </p>
        <p class="oac-footer__legal">
          © {{ year }} OpenAuthCert Initiative ·
          <a :href="`${GITHUB_REPO_URL}/blob/main/LICENSE`" rel="noopener">Apache-2.0 licensed</a>
        </p>
      </div>
      <div class="oac-footer__col">
        <p class="oac-footer__title">Navigate</p>
        <ul>
          <li><a href="/registry">Badge registry</a></li>
          <li><a href="/verify">Verify a badge</a></li>
          <li><a href="/spec">Specification</a></li>
          <li><a href="/apply">Apply</a></li>
          <li><a href="/faq">FAQ</a></li>
        </ul>
      </div>
      <div class="oac-footer__col">
        <p class="oac-footer__title">Project</p>
        <ul>
          <li><a href="/governance">Governance</a></li>
          <li><a href="/trust">Trust model</a></li>
          <li><a href="/privacy">Privacy</a></li>
          <li><a href="/contact">Contact</a></li>
          <li><a :href="GITHUB_REPO_URL" rel="noopener">GitHub</a></li>
        </ul>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.oac-footer {
  border-top: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  margin-top: 3rem;
}
.oac-footer__inner {
  max-width: 1152px;
  margin: 0 auto;
  padding: 2.25rem 1.5rem 2.5rem;
  display: grid;
  grid-template-columns: 2fr 1fr 1fr;
  gap: 2rem;
}
@media (max-width: 719px) {
  .oac-footer__inner {
    grid-template-columns: 1fr;
    gap: 1.25rem;
  }
}
.oac-footer__logo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 0 0.5rem;
  font-size: 1.05rem;
}
.oac-footer__tag {
  margin: 0 0 0.75rem;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  max-width: 34ch;
}
.oac-footer__legal {
  margin: 0;
  color: var(--vp-c-text-3);
  font-size: 0.85rem;
}
.oac-footer__legal a {
  color: var(--vp-c-text-2);
  text-decoration: underline;
}
.oac-footer__title {
  margin: 0 0 0.6rem;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--vp-c-text-2);
}
.oac-footer__col ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.oac-footer__col li {
  margin: 0.35rem 0;
}
.oac-footer__col a {
  color: var(--vp-c-text-1);
  font-size: 0.92rem;
  text-decoration: none;
}
.oac-footer__col a:hover {
  color: var(--vp-c-brand-1);
}
</style>
