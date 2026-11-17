// Response headers for the demo deployment (used by scripts/build-demo-output.mjs at build time).
// Plain Node/browser-agnostic code so Vitest can cover it.

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

/**
 * DEMO_ALLOWED_PARENTS: comma-separated exact origins that may frame the demo, e.g.
 * "https://idesign-site.vercel.app,https://idesign-admin.vercel.app". No wildcards, paths or
 * credentials; https only (http is accepted for localhost testing). Throws on anything else so a
 * typo fails the build instead of silently widening or breaking the policy.
 */
export function parseAllowedParents(value) {
  const out = []
  for (const raw of String(value ?? '').split(',')) {
    const entry = raw.trim()
    if (!entry) continue
    let url
    try {
      url = new URL(entry)
    } catch {
      throw new Error(`DEMO_ALLOWED_PARENTS: "${entry}" is not an origin like https://example.com`)
    }
    const local = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname)
    if (url.protocol !== 'https:' && !local) throw new Error(`DEMO_ALLOWED_PARENTS: "${entry}" must use https`)
    if (url.origin !== entry || entry.includes('*')) {
      throw new Error(`DEMO_ALLOWED_PARENTS: "${entry}" must be an exact origin (no wildcard, path, query or trailing slash)`)
    }
    if (!out.includes(url.origin)) out.push(url.origin)
  }
  return out
}

/** Headers for every response of the demo. Nothing third-party, no network access from the page. */
export function demoHeaders(parents) {
  const csp = [
    "default-src 'none'",
    "script-src 'self'",
    // React sets inline style attributes; no inline <style> or <script> elements are used.
    "style-src 'self' 'unsafe-inline'",
    // blob:/data: = images a visitor picks from their own device (they never leave the browser).
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'none'",
    "manifest-src 'self'",
    "media-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors ${parents.length ? parents.join(' ') : "'none'"}`,
  ].join('; ')
  return {
    'Content-Security-Policy': csp,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()',
    'Strict-Transport-Security': 'max-age=63072000',
    'X-Robots-Tag': 'noindex, nofollow',
  }
}
