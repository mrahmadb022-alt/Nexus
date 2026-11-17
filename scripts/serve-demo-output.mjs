// Local stand-in for Vercel serving .vercel/output: static files plus the routes/headers from
// config.json, so tests check the exact headers the deployment will send.
// Usage: node scripts/serve-demo-output.mjs [port]
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '.vercel', 'output')
const staticDir = join(root, 'static')
const config = JSON.parse(readFileSync(join(root, 'config.json'), 'utf8'))
const port = Number(process.argv[2] ?? 5175)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json',
}

function fileFor(pathname) {
  const p = normalize(join(staticDir, decodeURIComponent(pathname)))
  if (!p.startsWith(staticDir)) return null
  return existsSync(p) && statSync(p).isFile() ? p : null
}

createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  let target = pathname
  let file = null
  let afterFilesystem = false
  for (const route of config.routes) {
    if (route.handle === 'filesystem') {
      file = fileFor(target)
      if (file) break
      afterFilesystem = true
      continue
    }
    if (!new RegExp(route.src).test(target)) continue
    for (const [k, v] of Object.entries(route.headers ?? {})) res.setHeader(k, v)
    if (route.dest) {
      target = route.dest
      if (afterFilesystem) file = fileFor(target)
    }
    if (!route.continue) break
  }
  if (!file) {
    res.writeHead(404).end('Not found')
    return
  }
  res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream')
  res.end(readFileSync(file))
}).listen(port, () => console.log(`demo output on http://localhost:${port}`))
