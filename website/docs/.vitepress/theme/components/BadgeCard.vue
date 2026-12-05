<script setup lang="ts">
import { computed } from 'vue'
import { statusSvgUrl, registryDeepLink } from '@openauthcert/core/browser'
import { GITHUB_REPO_URL, SITE_URL } from '../site-config'
import type { Badge } from '../../registry'
import EvidenceLinks from './EvidenceLinks.vue'

const props = defineProps<{ badge: Badge }>()

const issued = computed(() => formatDate(props.badge.issued_at))
const expires = computed(() =>
  props.badge.expires_at ? formatDate(props.badge.expires_at) : undefined,
)
const revoked = computed(() =>
  props.badge.revoked_at ? formatDate(props.badge.revoked_at) : undefined,
)

const jsonUrl = computed(() => `${GITHUB_REPO_URL}/blob/main/${props.badge.path}`)
const badgeImg = computed(() => statusSvgUrl(props.badge, SITE_URL))
const badgeImgWhite = computed(() => statusSvgUrl(props.badge, SITE_URL, 'white'))
const registryUrl = computed(() => registryDeepLink(props.badge, SITE_URL))

const embedMarkdown = computed(
  () => `[![OpenAuthCert](${badgeImg.value})](${registryUrl.value})`,
)
const embedHtml = computed(
  () => `<a href="${registryUrl.value}"><img src="${badgeImg.value}" alt="OpenAuthCert status"></a>`,
)
const widgetSnippet = computed(
  () =>
    `<div data-openauthcert\n` +
    `     data-vendor="${props.badge.vendor}"\n` +
    `     data-application="${props.badge.application}"\n` +
    `     data-version="${props.badge.version}"></div>\n` +
    `<script src="${SITE_URL}/embed.js" async><\/script>`,
)

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date)
}
</script>

<template>
  <article class="oac-card badge-card" :class="{ inactive: badge.effective !== 'certified' }">
    <header class="badge-card__header">
      <div>
        <h3 class="badge-card__title">
          <span class="vendor">{{ badge.vendorName ?? badge.vendor }}</span>
          <span class="sep">/</span>
          <span>{{ badge.application }}</span>
        </h3>
        <p class="badge-card__meta">
          v{{ badge.version }} · <code>{{ badge.badge_type }}</code>
          <span v-if="badge.example" class="badge-card__example">Example</span>
        </p>
      </div>
      <span class="oac-status" :data-status="badge.effective">{{ badge.effective }}</span>
    </header>

    <dl class="badge-card__dates">
      <div>
        <dt>Issued</dt>
        <dd>{{ issued }}</dd>
      </div>
      <div v-if="badge.expires_at">
        <dt>{{ badge.effective === 'expired' ? 'Expired' : 'Expires' }}</dt>
        <dd>{{ expires }}</dd>
      </div>
      <div v-if="badge.revoked_at">
        <dt>Revoked</dt>
        <dd>{{ revoked }}</dd>
      </div>
    </dl>

    <p v-if="badge.notes" class="badge-card__notes">{{ badge.notes }}</p>

    <EvidenceLinks :badge="badge" />

    <p class="badge-card__links">
      <a :href="jsonUrl" rel="noopener" target="_blank">View signed JSON ↗</a>
    </p>

    <details class="badge-card__embed">
      <summary>Embed this badge</summary>
      <p>
        A live status image — it flips to <em>expired</em> or <em>revoked</em> automatically.
        Clicking it opens this registry entry.
      </p>
      <div class="badge-card__variants">
        <span class="badge-card__variant badge-card__variant--light">
          <img :src="badgeImg" alt="OpenAuthCert status preview" height="20" />
        </span>
        <span class="badge-card__variant badge-card__variant--dark">
          <img :src="badgeImgWhite" alt="OpenAuthCert status preview, white variant" height="20" />
        </span>
      </div>
      <p class="badge-card__variant-hint">
        Two variants: the default (dark label) and a white one for dark pages —
        append <code>-white.svg</code> to the image URL, or set
        <code>data-variant="white"</code> on the widget.
      </p>
      <label>Markdown</label>
      <pre><code>{{ embedMarkdown }}</code></pre>
      <label>HTML</label>
      <pre><code>{{ embedHtml }}</code></pre>
      <label>Clickable widget (JS)</label>
      <pre><code>{{ widgetSnippet }}</code></pre>
    </details>
  </article>
</template>

<style scoped>
.badge-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.badge-card.inactive {
  opacity: 0.92;
}
.badge-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}
.badge-card__title {
  margin: 0;
  font-size: 1.05rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  align-items: baseline;
}
.badge-card__title .vendor {
  font-weight: 700;
}
.badge-card__title .sep {
  color: var(--vp-c-text-3);
}
.badge-card__meta {
  margin: 0.25rem 0 0;
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}
.badge-card__example {
  font-size: 0.68rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--vp-c-brand-1);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 999px;
  padding: 0.08rem 0.5rem;
}
.badge-card__dates {
  display: flex;
  gap: 1.5rem;
  margin: 0;
}
.badge-card__dates dt {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}
.badge-card__dates dd {
  margin: 0.2rem 0 0;
  font-weight: 600;
  font-size: 0.92rem;
}
.badge-card__notes {
  margin: 0;
  padding: 0.6rem 0.8rem;
  border-left: 3px solid var(--vp-c-brand-1);
  background: var(--vp-c-bg);
  border-radius: 0 8px 8px 0;
  color: var(--vp-c-text-2);
  font-size: 0.88rem;
}
.badge-card__links {
  margin: 0;
  font-size: 0.88rem;
}
.badge-card__embed {
  font-size: 0.88rem;
  border-top: 1px dashed var(--vp-c-divider);
  padding-top: 0.6rem;
}
.badge-card__embed summary {
  cursor: pointer;
  font-weight: 600;
  color: var(--vp-c-brand-1);
}
.badge-card__embed label {
  display: block;
  margin-top: 0.5rem;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}
.badge-card__embed pre {
  margin: 0.25rem 0 0;
  padding: 0.5rem 0.75rem;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow-x: auto;
  font-size: 0.78rem;
}
.badge-card__embed img {
  margin-top: 0.5rem;
}
.badge-card__variants {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: 0.25rem;
}
.badge-card__variant {
  display: inline-flex;
  align-items: center;
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
}
.badge-card__variant img {
  margin-top: 0;
}
.badge-card__variant--light {
  background: #ffffff;
}
.badge-card__variant--dark {
  background: #0f172a;
}
.badge-card__variant-hint {
  font-size: 0.78rem;
  color: var(--vp-c-text-2);
  margin: 0.25rem 0 0;
}
</style>
