/**
 * Build-time registry data for the website. Loads every badge JSON (and the
 * vendor directory) with import.meta.glob, normalizes it, and exposes search.
 * All filtering runs client-side on the preloaded data — no backend.
 */
import type { Badge as CoreBadge, EffectiveStatus } from '@openauthcert/core/browser'
import { effectiveStatus } from '@openauthcert/core/browser'
import vendorsFile from '../../../registry/vendor-registry/vendors.json'

export interface Vendor {
  id: string
  name: string
  website?: string
  contact?: string
  example?: boolean
}

export type Badge = CoreBadge & {
  /** vendor/application/version */
  slug: string
  /** repo-relative path of the JSON file */
  path: string
  /** display name from vendors.json, when known */
  vendorName?: string
  /** marked as a documentation example in vendors.json */
  example?: boolean
  effective: EffectiveStatus
}

export interface SearchParams {
  q?: string
  vendor?: string
  app?: string
  type?: string
  status?: string
  sort?: 'newest' | 'vendor' | 'app' | 'version'
}

const files = import.meta.glob('../../../registry/badge-registry/**/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
})

export const VENDORS: Vendor[] = (vendorsFile as { vendors: Vendor[] }).vendors ?? []
const vendorById = new Map(VENDORS.map((v) => [v.id, v]))

function normalize(): Badge[] {
  const items: Badge[] = []
  for (const key of Object.keys(files)) {
    const raw = (files as Record<string, string>)[key]!
    const data = JSON.parse(raw) as CoreBadge
    const segs = key.split('/').slice(-3) // vendor/app/version.json
    const [vendor, application, vfile] = segs as [string, string, string]
    const version = vfile.replace(/\.json$/, '')
    const meta = vendorById.get(data.vendor || vendor)
    items.push({
      ...data,
      vendor: data.vendor || vendor,
      application: data.application || application,
      version: data.version || version,
      slug: `${vendor}/${application}/${version}`,
      path: `registry/badge-registry/${vendor}/${application}/${vfile}`,
      vendorName: meta?.name,
      example: meta?.example === true,
      effective: effectiveStatus(data),
    })
  }
  return items
}

const ALL: Badge[] = normalize()

export function getAllBadges(): Badge[] {
  return ALL.slice()
}

export function facets() {
  const vendors = new Set<string>()
  const apps = new Set<string>()
  const types = new Set<string>()
  const statuses = new Set<string>()
  for (const b of ALL) {
    vendors.add(b.vendor)
    apps.add(b.application)
    types.add(b.badge_type)
    statuses.add(b.effective)
  }
  return {
    vendors: [...vendors].sort(),
    apps: [...apps].sort(),
    types: [...types].sort(),
    statuses: [...statuses].sort(),
  }
}

export function searchBadges(p: SearchParams = {}): Badge[] {
  let items = getAllBadges()
  const q = (p.q || '').toLowerCase()
  if (q) {
    // Searches vendor, display name, application, version, type, status AND notes.
    items = items.filter((b) =>
      [b.vendor, b.vendorName, b.application, b.version, b.badge_type, b.effective, b.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }
  if (p.vendor) items = items.filter((b) => b.vendor === p.vendor)
  if (p.app) items = items.filter((b) => b.application === p.app)
  if (p.type) items = items.filter((b) => b.badge_type === p.type)
  if (p.status) items = items.filter((b) => b.effective === p.status)

  switch (p.sort) {
    case 'vendor':
      items.sort((a, b) => a.vendor.localeCompare(b.vendor))
      break
    case 'app':
      items.sort((a, b) => a.application.localeCompare(b.application))
      break
    case 'version':
      items.sort((a, b) => cmpVersionDesc(a.version, b.version))
      break
    default:
      items.sort(
        (a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime(),
      )
  }
  return items
}

function cmpVersionDesc(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0)
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pb[i] || 0) - (pa[i] || 0)
    if (d) return d
  }
  return 0
}
