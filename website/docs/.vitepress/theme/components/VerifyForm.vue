<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { canonicalize, effectiveStatus } from '@openauthcert/core/browser'
import publicKeyPem from '../../../public/public_key.pem?raw'

interface VerificationState {
  status: 'idle' | 'valid' | 'invalid' | 'error' | 'stale'
  message: string
  details?: string
}

const state = reactive<VerificationState>({
  status: 'idle',
  message: 'Paste a badge JSON document to verify.',
})
const badgeJson = ref('')
const disabled = computed(() => !badgeJson.value.trim())

async function verify(): Promise<void> {
  if (!badgeJson.value.trim()) return
  try {
    const parsed = JSON.parse(badgeJson.value)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Badge JSON must be an object.')
    }
    const signatureBase64 = (parsed as Record<string, unknown>).digital_signature
    if (typeof signatureBase64 !== 'string' || !signatureBase64.length) {
      throw new Error('digital_signature field missing or empty.')
    }

    const { digital_signature, ...payload } = parsed as Record<string, unknown>
    void digital_signature
    const canonical = canonicalize(payload)
    const signature = base64ToBytes(signatureBase64)
    const key = await loadPublicKey()
    const valid = await globalThis.crypto.subtle.verify(
      { name: 'Ed25519' },
      key,
      signature,
      new TextEncoder().encode(canonical),
    )

    if (!valid) {
      state.status = 'invalid'
      state.message = 'Signature verification failed.'
      state.details = 'The digital signature does not match the badge payload.'
      return
    }

    // Signature holds — now report the lifecycle status (expiry/revocation).
    const status = effectiveStatus(
      payload as {
        status: 'certified' | 'pending' | 'revoked' | 'denied'
        expires_at: string
        revoked_at?: string
      },
    )
    if (status === 'certified') {
      state.status = 'valid'
      state.message = 'Valid and current — signature verified, certification active.'
      state.details = payload.expires_at
        ? `Certification valid until ${formatDate(String(payload.expires_at))}.`
        : undefined
    } else {
      state.status = 'stale'
      state.message = `Signature verified, but this badge is ${status.toUpperCase()}.`
      state.details =
        status === 'expired'
          ? `Certification lapsed on ${formatDate(String(payload.expires_at ?? ''))}. The vendor must renew.`
          : status === 'revoked'
            ? `Certification was revoked${payload.revoked_at ? ' on ' + formatDate(String(payload.revoked_at)) : ''}.`
            : `Current status: ${status}.`
    }
  } catch (error) {
    state.status = 'error'
    state.message = 'Unable to verify badge.'
    state.details = error instanceof Error ? error.message : String(error)
  }
}

async function loadPublicKey(): Promise<CryptoKey> {
  if (!('crypto' in globalThis) || !globalThis.crypto?.subtle) {
    throw new Error('Ed25519 verification needs a browser with Web Crypto support.')
  }
  return globalThis.crypto.subtle.importKey(
    'spki',
    pemToBytes(publicKeyPem),
    { name: 'Ed25519' },
    true,
    ['verify'],
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date)
}

function pemToBytes(pem: string): ArrayBuffer {
  const contents = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '')
  return base64ToBytes(contents).buffer as ArrayBuffer
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

async function copyKey(): Promise<void> {
  try {
    await navigator.clipboard.writeText(publicKeyPem.trim())
    state.status = 'idle'
    state.message = 'Public key copied to clipboard.'
    state.details = undefined
  } catch (error) {
    state.status = 'error'
    state.message = 'Unable to copy public key.'
    state.details = error instanceof Error ? error.message : String(error)
  }
}
</script>

<template>
  <section class="verify-form" aria-label="Verify badge signature">
    <label class="verify-form__field">
      <span>Badge JSON</span>
      <textarea
        v-model="badgeJson"
        rows="12"
        spellcheck="false"
        placeholder='{ "vendor": "acme-cloud", … }'
      ></textarea>
    </label>
    <div class="verify-form__actions">
      <button type="button" class="oac-btn" :disabled="disabled" @click="verify">
        Verify signature
      </button>
      <button type="button" class="oac-btn secondary" @click="copyKey">
        Copy public key
      </button>
    </div>
    <output class="verify-form__status" :data-status="state.status" aria-live="polite">
      <strong>{{ state.message }}</strong>
      <span v-if="state.details" class="details">{{ state.details }}</span>
    </output>
  </section>
</template>

<style scoped>
.verify-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.verify-form__field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-weight: 600;
  font-size: 0.9rem;
}
textarea {
  width: 100%;
  font-family: var(--vp-font-family-mono);
  font-size: 0.82rem;
  border-radius: var(--oac-radius);
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  padding: 0.75rem;
  min-height: 260px;
}
textarea:focus {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
.verify-form__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.oac-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.verify-form__status {
  border-radius: var(--oac-radius);
  padding: 0.85rem 1rem;
  background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.verify-form__status[data-status='valid'] {
  border-color: var(--oac-status-certified);
  background: var(--oac-status-certified-soft);
}
.verify-form__status[data-status='stale'] {
  border-color: var(--oac-status-pending);
  background: var(--oac-status-pending-soft);
}
.verify-form__status[data-status='invalid'],
.verify-form__status[data-status='error'] {
  border-color: var(--oac-status-revoked);
  background: var(--oac-status-revoked-soft);
}
.details {
  font-size: 0.88rem;
  color: var(--vp-c-text-2);
}
</style>
