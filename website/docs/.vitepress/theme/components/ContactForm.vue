<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { FORMSPREE_FORM_ID, CONTACT_FORM_ENABLED } from '../site-config'

const form = reactive({ name: '', email: '', message: '', consent: false })
const sending = ref(false)
const result = ref<'idle' | 'ok' | 'error'>('idle')
const errorDetail = ref('')

const canSubmit = computed(
  () =>
    CONTACT_FORM_ENABLED &&
    !sending.value &&
    form.name.trim() !== '' &&
    form.email.includes('@') &&
    form.message.trim() !== '' &&
    form.consent,
)

async function submit(): Promise<void> {
  if (!canSubmit.value) return
  sending.value = true
  result.value = 'idle'
  try {
    const res = await fetch(`https://formspree.io/f/${FORMSPREE_FORM_ID}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        name: form.name,
        email: form.email,
        message: form.message,
        consent: 'granted',
      }),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { errors?: { message: string }[] } | null
      throw new Error(body?.errors?.map((e) => e.message).join('; ') || `HTTP ${res.status}`)
    }
    result.value = 'ok'
    form.name = ''
    form.email = ''
    form.message = ''
    form.consent = false
  } catch (err) {
    result.value = 'error'
    errorDetail.value = err instanceof Error ? err.message : String(err)
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div>
    <div v-if="!CONTACT_FORM_ENABLED" class="contact-disabled" role="status">
      <strong>The contact form is not yet activated.</strong>
      <p>
        Mail sent here would go nowhere, so the form is disabled until the Formspree
        form ID is configured. Meanwhile, please use
        <a href="https://github.com/openauthcert/openauthcert/issues" rel="noopener">GitHub issues</a>.
      </p>
    </div>

    <form class="contact-form" :class="{ muted: !CONTACT_FORM_ENABLED }" @submit.prevent="submit">
      <label>
        <span>Name <em>*</em></span>
        <input v-model="form.name" type="text" name="name" autocomplete="name" :disabled="!CONTACT_FORM_ENABLED" required />
      </label>
      <label>
        <span>Email <em>*</em></span>
        <input v-model="form.email" type="email" name="email" autocomplete="email" :disabled="!CONTACT_FORM_ENABLED" required />
      </label>
      <label>
        <span>Message <em>*</em></span>
        <textarea v-model="form.message" name="message" rows="7" :disabled="!CONTACT_FORM_ENABLED" required></textarea>
      </label>
      <label class="contact-form__consent">
        <input v-model="form.consent" type="checkbox" :disabled="!CONTACT_FORM_ENABLED" required />
        <span>
          I consent to the processing of the data above for the purpose of answering my
          inquiry, as described in the <a href="/privacy">Privacy Policy</a>. <em>*</em>
        </span>
      </label>
      <button type="submit" class="oac-btn" :disabled="!canSubmit">
        {{ sending ? 'Sending…' : 'Send message' }}
      </button>

      <output v-if="result === 'ok'" class="contact-form__result ok" aria-live="polite">
        Thank you — your message was sent.
      </output>
      <output v-else-if="result === 'error'" class="contact-form__result err" aria-live="polite">
        Sending failed: {{ errorDetail }}. Please try again or open a GitHub issue.
      </output>
    </form>
  </div>
</template>

<style scoped>
.contact-disabled {
  border: 1px solid var(--oac-status-pending);
  background: var(--oac-status-pending-soft);
  border-radius: var(--oac-radius);
  padding: 0.9rem 1.1rem;
  margin: 1rem 0;
  font-size: 0.92rem;
}
.contact-disabled p {
  margin: 0.35rem 0 0;
}
.contact-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  max-width: 560px;
  margin-top: 1rem;
}
.contact-form.muted {
  opacity: 0.6;
}
.contact-form label {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-weight: 600;
  font-size: 0.9rem;
}
.contact-form em {
  color: var(--oac-status-revoked);
  font-style: normal;
}
.contact-form input[type='text'],
.contact-form input[type='email'],
.contact-form textarea {
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  background: var(--vp-c-bg-soft);
  padding: 0.6rem 0.8rem;
  font-size: 0.92rem;
  font-family: inherit;
}
.contact-form input:focus,
.contact-form textarea:focus {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 1px;
}
.contact-form__consent {
  flex-direction: row !important;
  align-items: flex-start;
  gap: 0.6rem !important;
  font-weight: 400 !important;
  font-size: 0.86rem !important;
  color: var(--vp-c-text-2);
}
.contact-form__consent input {
  margin-top: 0.25rem;
}
.oac-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.contact-form__result {
  border-radius: 10px;
  padding: 0.7rem 0.9rem;
  font-size: 0.9rem;
}
.contact-form__result.ok {
  background: var(--oac-status-certified-soft);
  color: var(--oac-status-certified);
}
.contact-form__result.err {
  background: var(--oac-status-revoked-soft);
  color: var(--oac-status-revoked);
}
</style>
