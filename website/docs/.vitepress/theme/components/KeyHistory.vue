<!--
  Public trust-root rotation log. Renders specs/badge-spec/key-history.json
  (appended automatically by the rotate-key workflow) at build time, so the
  table on /trust can never drift from the repository's record.
-->
<script setup lang="ts">
import history from '../../../../../specs/badge-spec/key-history.json'

interface Entry {
  rotated_at: string
  public_key_sha256: string
  note?: string
}

// Newest first; the top row is the key currently in service.
const entries = [...(history as Entry[])].reverse()

function day(iso: string): string {
  return iso.slice(0, 10)
}
</script>

<template>
  <div class="key-history">
    <table>
      <thead>
        <tr>
          <th>In service since</th>
          <th>Public key fingerprint (SHA-256)</th>
          <th>Note</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(e, i) in entries" :key="e.rotated_at">
          <td class="when">
            {{ day(e.rotated_at) }}
            <span v-if="i === 0" class="current">current</span>
            <span v-else class="retired">retired</span>
          </td>
          <td><code class="fp">{{ e.public_key_sha256 }}</code></td>
          <td class="note">{{ e.note }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.key-history {
  overflow-x: auto;
}
.when {
  white-space: nowrap;
}
.fp {
  word-break: break-all;
  font-size: 12px;
}
.note {
  font-size: 13px;
  color: var(--vp-c-text-2);
  min-width: 14rem;
}
.current,
.retired {
  display: inline-block;
  margin-left: 8px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}
.current {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}
.retired {
  background: var(--vp-c-default-soft);
  color: var(--vp-c-text-2);
}
</style>
