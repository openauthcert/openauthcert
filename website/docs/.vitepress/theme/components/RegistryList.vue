<script setup lang="ts">
import { computed } from 'vue'
import type { Badge } from '../../registry'
import BadgeCard from './BadgeCard.vue'

const props = defineProps<{
  items: Badge[]
  page: number
  pageSize: number
  total: number
}>()

const emit = defineEmits<{ (e: 'change-page', page: number): void }>()

const from = computed(() =>
  props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1,
)
const to = computed(() => Math.min(props.page * props.pageSize, props.total))
const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
</script>

<template>
  <section aria-live="polite">
    <p class="registry-list__meta">
      <strong>{{ total }}</strong> result{{ total === 1 ? '' : 's' }}
      <span v-if="total > 0"> · showing {{ from }}–{{ to }}</span>
    </p>
    <p v-if="total === 0" class="registry-list__empty">
      No badges match the current filters.
    </p>
    <div class="registry-list__grid">
      <BadgeCard v-for="b in items" :key="b.slug" :badge="b" />
    </div>
    <nav v-if="pages > 1" class="registry-list__pager" aria-label="Pagination">
      <button type="button" :disabled="page <= 1" @click="emit('change-page', page - 1)">
        ← Previous
      </button>
      <span>Page {{ page }} / {{ pages }}</span>
      <button type="button" :disabled="page >= pages" @click="emit('change-page', page + 1)">
        Next →
      </button>
    </nav>
  </section>
</template>

<style scoped>
.registry-list__meta {
  color: var(--vp-c-text-2);
  font-size: 0.9rem;
  margin: 0 0 0.75rem;
}
.registry-list__empty {
  padding: 2rem;
  text-align: center;
  border: 1px dashed var(--vp-c-divider);
  border-radius: var(--oac-radius);
  color: var(--vp-c-text-2);
}
.registry-list__grid {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
}
.registry-list__pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin-top: 1.5rem;
}
.registry-list__pager button {
  padding: 0.45rem 0.9rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  cursor: pointer;
}
.registry-list__pager button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.registry-list__pager button:not(:disabled):hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
</style>
