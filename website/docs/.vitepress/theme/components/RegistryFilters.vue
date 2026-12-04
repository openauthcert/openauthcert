<script setup lang="ts">
import { reactive, watch } from 'vue'
import { useRoute, useRouter } from 'vitepress'

export interface RegistryQuery {
  q?: string
  vendor?: string
  app?: string
  type?: string
  status?: string
}

const props = defineProps<{
  vendors: string[]
  apps: string[]
  types: string[]
  statuses: string[]
}>()

const emit = defineEmits<{ (e: 'update:query', value: RegistryQuery): void }>()

const filterKeys = ['q', 'vendor', 'app', 'type', 'status'] as const
// Initialize every key to '' so <select v-model> always has a matching option.
const local = reactive<Record<string, string>>(
  Object.fromEntries(filterKeys.map((k) => [k, ''])),
)

const route = useRoute()
const router = useRouter()

function parseQuery(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const params = new URLSearchParams(window.location.search)
  const out: Record<string, string> = {}
  for (const key of filterKeys) {
    const v = params.get(key)
    if (v) out[key] = v
  }
  return out
}

// Hydrate from the URL query on load AND on navigation — this is what makes
// embed deep links (/registry?vendor=…&app=…) pre-filter.
watch(
  () => route.path + (typeof window !== 'undefined' ? window.location.search : ''),
  () => {
    const query = parseQuery()
    let changed = false
    for (const key of filterKeys) {
      const next = query[key]
      if ((next ?? '') !== (local[key] ?? '')) {
        changed = true
        local[key] = next ?? ''
      }
    }
    if (changed) emitQuery()
  },
  { immediate: true },
)

function applyRoute(): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  for (const key of filterKeys) {
    const v = local[key]
    if (v) params.set(key, v)
    else params.delete(key)
  }
  const qs = params.toString()
  router.go(`${route.path}${qs ? `?${qs}` : ''}`)
}

function emitQuery(): void {
  const q: Record<string, string> = {}
  for (const key of filterKeys) if (local[key]) q[key] = local[key]
  emit('update:query', q)
}

function onInput(): void {
  emitQuery()
  applyRoute()
}

function clearAll(): void {
  for (const key of filterKeys) local[key] = ''
  onInput()
}
</script>

<template>
  <form class="registry-filters" @submit.prevent>
    <label class="registry-filters__search">
      <span class="visually-hidden">Search badges</span>
      <input
        v-model="local.q"
        type="search"
        placeholder="Search vendor, application, notes…"
        @input="onInput"
      />
    </label>
    <div class="registry-filters__row">
      <select v-model="local.vendor" @change="onInput">
        <option value="">All vendors</option>
        <option v-for="v in props.vendors" :key="v" :value="v">{{ v }}</option>
      </select>
      <select v-model="local.app" @change="onInput">
        <option value="">All applications</option>
        <option v-for="a in props.apps" :key="a" :value="a">{{ a }}</option>
      </select>
      <select v-model="local.type" @change="onInput">
        <option value="">All badge types</option>
        <option v-for="t in props.types" :key="t" :value="t">{{ t }}</option>
      </select>
      <select v-model="local.status" @change="onInput">
        <option value="">All statuses</option>
        <option v-for="s in props.statuses" :key="s" :value="s">{{ s }}</option>
      </select>
      <button type="button" class="registry-filters__clear" @click="clearAll">
        Clear
      </button>
    </div>
  </form>
</template>

<style scoped>
.registry-filters {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 1rem 0 1.5rem;
}
.registry-filters__search input {
  width: 100%;
  padding: 0.65rem 0.9rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  font-size: 0.95rem;
}
.registry-filters__search input:focus {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 1px;
}
.registry-filters__row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.registry-filters__row select {
  flex: 1 1 10rem;
  padding: 0.5rem 0.65rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  font-size: 0.9rem;
}
.registry-filters__clear {
  padding: 0.5rem 0.9rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: transparent;
  color: var(--vp-c-text-2);
  cursor: pointer;
}
.registry-filters__clear:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
