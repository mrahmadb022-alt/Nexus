// Turns the demo build (dist/) into a Vercel Build Output API v3 bundle (.vercel/output) with the
// demo's security headers. Run by `npm run build:demo` after `vite build --mode demo`.
//
// Headers are computed here, at build time, from DEMO_ALLOWED_PARENTS (the exact origins allowed to
// frame the demo), so the policy lives in the deployment itself: no middleware, nothing per request.
// Changing DEMO_ALLOWED_PARENTS therefore needs a redeploy.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { demoHeaders, parseAllowedParents } from '../src/lib/demoHeaders.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const out = join(root, '.vercel', 'output')

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html is missing: run `vite build --mode demo` first.')
  process.exit(1)
}

let parents
try {
  parents = parseAllowedParents(process.env.DEMO_ALLOWED_PARENTS)
} catch (e) {
  console.error(e.message)
  process.exit(1)
}

const headers = demoHeaders(parents)

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
cpSync(dist, join(out, 'static'), { recursive: true })

const config = {
  version: 3,
  routes: [
    { src: '^/assets/(.*)$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '^/(.*)$', headers, continue: true },
    { handle: 'filesystem' },
    // Single-page app: every other path renders index.html.
    { src: '^/(.*)$', dest: '/index.html' },
  ],
}
writeFileSync(join(out, 'config.json'), JSON.stringify(config, null, 2))

console.log(
  `Demo output written to .vercel/output (${parents.length} allowed parent origin${parents.length === 1 ? '' : 's'}` +
    `${parents.length ? '' : ": framing blocked everywhere, frame-ancestors 'none'"}).`,
)
