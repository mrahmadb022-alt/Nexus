// Every business demo in this folder: src/tenants/<slug>/<any>.json (+ the logo file it names)
// is served at /<slug>. Adding a business means adding a folder, with no code changes. The JSON
// is checked when the app loads (lib/tenant.js), so a broken file fails loudly.

import { normalizeTenant, tenantForPath } from '../lib/tenant'
import { paletteFromBrand } from '../lib/brandPalette'

const configs = import.meta.glob('./*/*.json', { eager: true, import: 'default' })
// Vite copies matched images into the build and gives back their served (hashed) URL.
const images = import.meta.glob('./*/*.{png,jpg,jpeg,webp,svg}', { eager: true, import: 'default', query: '?url' })

const folderOf = (path) => path.split('/')[1]

function loadTenants() {
  const bySlug = new Map()
  for (const [path, raw] of Object.entries(configs)) {
    const slug = folderOf(path)
    if (bySlug.has(slug)) throw new Error(`Tenant "${slug}": more than one JSON file in src/tenants/${slug}/`)
    const logoUrl = raw?.logo ? (images[`./${slug}/${raw.logo}`] ?? null) : null
    const tenant = normalizeTenant(slug, raw, logoUrl)
    bySlug.set(slug, { ...tenant, palette: paletteFromBrand(tenant.brand) })
  }
  return [...bySlug.values()]
}

export const TENANTS = loadTenants()

/** The tenant for a URL path (first segment = slug), or null for the regular app. */
export const tenantFromPathname = (pathname) => tenantForPath(pathname, TENANTS)
