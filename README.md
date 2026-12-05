# OpenAuthCert

**Signed, verifiable certifications that identity essentials — LDAP, OIDC, SAML — stay free and out from behind enterprise paywalls.**

OpenAuthCert certifies that software products offer **open-identity support in their free tier**. Each certification (badge) is an Ed25519-signed JSON document in this repository's public registry, verifiable offline against the Initiative's public key — and re-checked nightly against the vendor's live endpoints.

Website: **[openauthcert.org](https://openauthcert.org)** · License: **Apache-2.0**

---

## Monorepo layout

| Path | What it is |
|---|---|
| `packages/core` | `@openauthcert/core` — canonicalization (the signing contract), Ed25519 sign/verify, badge types, lifecycle (`effectiveStatus`), embed URL helpers, Ajv schema validation. Pure modules are re-exported for the browser via `@openauthcert/core/browser`. |
| `packages/cli` | `@openauthcert/cli` — the `oac` tool: `keygen`, `sign`, `verify`, `validate`, `revoke`, `probe`. |
| `packages/server` | `@openauthcert/server` — Fastify badge server (`/badges`, `/verify`, admin-gated `/issue` + `/revoke`), rate-limited, Dockerized (Node 22). |
| `registry/` | The public registry: `badge-registry/<vendor>/<application>/<version>.json` (signed badges), `vendor-registry/vendors.json`, `evidence/` (probe output; history lives on the `evidence-data` branch). |
| `specs/badge-spec/` | `schema-v2.json` (single schema source), `public.pem` (single public-key source), archived v1 schema. |
| `website/` | VitePress site: docs, searchable registry, in-browser verifier, embeddable live status badges, contact + privacy pages. |
| `.github/workflows/` | CI, registry validation, Pages deploy (nightly), nightly compliance probe with 7-strike auto-revocation, one-click certification signing (`sign-badge`), weekly probe-backed auto-renewal (`renew-badges`), one-click key rotation with automatic registry re-signing (`rotate-key`), manual revocation. |

Toolchain: **Node 22**, **pnpm** (versions shared via `catalog:` in `pnpm-workspace.yaml`), TypeScript 6, vitest 5. The engine packages carry their own `vite` so vitest 5 coexists with VitePress's vite 5. TypeScript 7 is deliberately deferred.

## Quick start

```bash
pnpm install
pnpm build          # build core, cli, server
pnpm test           # 67 unit/integration tests
pnpm validate       # path + schema + signature check over the registry
pnpm site:build     # build the website (validates + regenerates badges/schemas/key)
```

### Working with badges

```bash
# Generate an Ed25519 keypair (prints the OAC_PRIVATE_KEY_B64 seed + public PEM)
make keygen

# Sign a badge in place (defaults issued_at=now, expires_at=+12 months)
make sign BADGE=registry/badge-registry/<v>/<a>/<ver>.json SEED=/path/to/seed.b64

# Verify one badge / the whole registry
make verify BADGE=registry/badge-registry/<v>/<a>/<ver>.json
make validate

# Re-test live compliance (writes dated evidence + revoke-list.json)
make probe
```

`--seed-b64` / `--pub` accept a literal value, a file path, or `@path`.

### Badge server (separate deployment — never on Pages)

```bash
docker build -f packages/server/Dockerfile -t openauthcert-server .
docker run -p 8080:8080 \
  -e OAC_PRIVATE_KEY_B64=... -e OAC_ADMIN_TOKEN=... \
  -v "$PWD/registry/badge-registry:/app/registry/badge-registry" \
  openauthcert-server
```

## How certification stays honest

1. **Signatures** — Ed25519 over canonical JSON (sorted keys, raw UTF-8, `digital_signature` excluded). The same `canonicalize` runs in Node and the browser, so a badge verifies identically in the CLI, CI, the server and the website.
2. **Expiry** — `expires_at` is signed and required; a certified badge past it reads as **expired** everywhere, with no re-signing (like TLS). Default window: 12 months.
3. **Nightly probe** — `probe-compliance.yml` re-tests each certified badge's `checks` endpoints (OIDC discovery, SAML metadata, LDAP TCP, docs paywall scan). Evidence + the per-badge failure counter are force-pushed to the `evidence-data` branch.
4. **7-strike auto-revocation** — a badge failing **seven consecutive runs** (a full week) is re-signed as revoked on a branch, and an auto-merging PR is opened (`gh pr create --body-file` + `gh pr merge --auto`). One outage never revokes anyone; the threshold crossing fires exactly once.
5. **Probe-backed auto-renewal** — `renew-badges.yml` (weekly) re-signs certified badges for another 12 months when their declared `checks` have a clean probe record and the expiry is within 30 days (or lapsed less than 30 days ago — the grace window). The probe's nightly re-verification stands in for the annual review; badges without `checks` renew through a manual review PR.
6. **Live embeds** — status SVGs under `/badges/…` are regenerated on every deploy and nightly; the `embed.js` widget links them to the vendor's registry entry. A stale "certified" image cannot linger.

## Operations runbook

### Secrets

| Secret | Used by | Purpose |
|---|---|---|
| `OAC_PRIVATE_KEY_B64` | `sign-badge`, `renew-badges`, `rotate-key`, `probe-compliance`, `revoke-on-fail` | Base64 raw 32-byte Ed25519 seed — **the trust root**. Without it, automated revocation/renewal log a warning and skip signing. |
| `OAC_ADMIN_TOKEN` | badge server runtime only | Bearer token gating `/issue` and `/revoke`. |

Set the seed (from `make keygen`, or the handover at the v2 launch):

```bash
gh secret set OAC_PRIVATE_KEY_B64 --body "<seed-base64>"
```

The **public** key is committed at `specs/badge-spec/public.pem` and served at `https://openauthcert.org/public_key.pem` — one source of truth; the site copies it at build time.

### Repository settings (one-time)

1. **Settings → General → Allow auto-merge** — required for the probe's and the manual revocation's auto-merging PRs.
2. **Branch protection on `main`** — require `ci` + `validate-badges`, and enable *"Require branches to be up to date before merging"* (prevents the overlapping-merge lockfile corruption that froze v1 CI for months).
3. The contact form needs a Formspree form ID in `website/docs/.vitepress/theme/site-config.ts` (`FORMSPREE_FORM_ID`); until then it renders disabled with a visible notice.

### Signing an application (maintainers)

Review the application PR, then run the **`sign-badge`** workflow with its PR number. Actions flips the badge to `certified`, stamps the 12-month window, signs it with the secret seed and opens an auto-merging PR that closes the application. The seed never leaves GitHub's secret store — no local tooling needed.

### Key rotation (one click, nothing goes invalid)

1. `make keygen` locally → store the NEW seed: `gh secret set OAC_PRIVATE_KEY_B64 --body "<seed>"`.
2. Run the **`rotate-key`** workflow (type `ROTATE` to confirm). It derives the matching `public.pem` from the secret, automatically **re-signs every signed badge in place** (statuses and dates untouched), archives the retired key under `specs/badge-spec/archive/` and appends the rotation to the public log `specs/badge-spec/key-history.json` — all validated and delivered through one auto-merging PR. The trust page renders the log, so rotations are publicly visible with no extra step.

The trust root was last rotated at the **v2 launch (2026-12)**; nothing signed before then verifies (by design — no real certifications existed).

### The `evidence-data` branch

Probe output (dated evidence + `probe-state.json`) lives on the force-pushed `evidence-data` branch, keeping `main` clean. Deleting the branch is safe: the next probe run recreates it and the 7-strike counters restart from zero.

## Applying for certification

See **[openauthcert.org/apply](https://openauthcert.org/apply)** — the whole flow is a public pull request, validated by CI and signed by the Initiative's maintainers after review.

---

© OpenAuthCert Initiative — advancing open, ethical identity access. Apache-2.0.
