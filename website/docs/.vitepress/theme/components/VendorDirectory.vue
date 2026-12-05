<script setup lang="ts">
import { VENDORS } from '../../registry'
</script>

<template>
  <div class="vendor-grid">
    <article v-for="v in VENDORS" :key="v.id" class="oac-card vendor-card">
      <h3>
        {{ v.name }}
        <span v-if="v.example" class="vendor-card__example">Example</span>
      </h3>
      <p class="vendor-card__id"><code>{{ v.id }}</code></p>
      <ul>
        <li v-if="v.website">
          <a :href="v.website" rel="noopener nofollow" target="_blank">Website ↗</a>
        </li>
        <li>
          <a :href="`/registry?vendor=${encodeURIComponent(v.id)}`">Badges in the registry</a>
        </li>
      </ul>
    </article>
  </div>
</template>

<style scoped>
.vendor-grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  margin: 1rem 0;
}
.vendor-card h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.vendor-card__example {
  font-size: 0.65rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--vp-c-brand-1);
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 999px;
  padding: 0.05rem 0.45rem;
}
.vendor-card__id {
  margin: 0 0 0.5rem;
  font-size: 0.85rem;
  color: var(--vp-c-text-2);
}
.vendor-card ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.9rem;
}
</style>
