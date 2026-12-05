---
title: Badge registry
description: Search the public registry of OpenAuthCert certifications by vendor, application, badge type and live status.
---

<script setup lang="ts">
import { computed, ref } from 'vue'
import RegistryFilters from './.vitepress/theme/components/RegistryFilters.vue'
import RegistryList from './.vitepress/theme/components/RegistryList.vue'
import VendorDirectory from './.vitepress/theme/components/VendorDirectory.vue'
import { facets, searchBadges, getAllBadges } from './.vitepress/registry'

const PAGE_SIZE = 20
const f = facets()
const query = ref({})
const sort = ref('newest')
const page = ref(1)

const results = computed(() => searchBadges({ ...query.value, sort: sort.value }))
const paged = computed(() =>
  results.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
)
const totalBadges = getAllBadges().length

function onQuery(q) {
  query.value = q
  page.value = 1
}
</script>

# Badge registry

The authoritative, Git-backed list of OpenAuthCert certifications — currently tracking
**{{ totalBadges }}** badge{{ totalBadges === 1 ? '' : 's' }}. Every entry is an
Ed25519-signed JSON document you can [verify yourself](/verify). Status is *live*:
certified badges flip to **expired** when their validity window lapses and to
**revoked** when compliance fails.

> [!NOTE]
> `acme-cloud` is a fictional vendor kept in the registry as a worked example of the
> badge format. It is not a real certification.

<RegistryFilters
  :vendors="f.vendors"
  :apps="f.apps"
  :types="f.types"
  :statuses="f.statuses"
  @update:query="onQuery"
/>

<label class="registry-sort">
  Sort by
  <select v-model="sort">
    <option value="newest">Newest first</option>
    <option value="vendor">Vendor A–Z</option>
    <option value="app">Application A–Z</option>
    <option value="version">Version (desc)</option>
  </select>
</label>

<RegistryList
  :items="paged"
  :page="page"
  :page-size="PAGE_SIZE"
  :total="results.length"
  @change-page="(p) => (page = p)"
/>

## Vendor directory

<VendorDirectory />

## Submitting to the registry

New certifications land through pull requests reviewed by the Initiative's maintainers —
see [Apply for certification](/apply). CI validates every submission against the
[badge schema](/spec) and verifies its signature before merge.

<style scoped>
.registry-sort {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--vp-c-text-2);
  margin-bottom: 1rem;
}
.registry-sort select {
  padding: 0.35rem 0.6rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}
</style>
