<script setup lang="ts">
import { computed } from 'vue'
import { EVIDENCE_BRANCH_URL } from '../site-config'
import type { Badge } from '../../registry'

const props = defineProps<{ badge: Badge }>()

const external = computed(() => props.badge.evidence_urls ?? [])
// Nightly probe evidence lives on the `evidence-data` branch (not on the site).
const probeEvidenceUrl = computed(
  () => `${EVIDENCE_BRANCH_URL}/${props.badge.vendor}/${props.badge.application}`,
)
</script>

<template>
  <div class="evidence">
    <p class="evidence__title">Evidence</p>
    <ul class="evidence__list">
      <li v-for="(url, i) in external" :key="url">
        <a :href="url" rel="noopener nofollow" target="_blank">Submitted evidence {{ i + 1 }} ↗</a>
      </li>
      <li>
        <a :href="probeEvidenceUrl" rel="noopener" target="_blank">Nightly probe evidence ↗</a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.evidence__title {
  margin: 0 0 0.25rem;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--vp-c-text-2);
}
.evidence__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 1rem;
  font-size: 0.88rem;
}
</style>
