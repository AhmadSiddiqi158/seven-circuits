// The built files, read once at the start. Requests are looked up in this list and never reach the disk.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff',
}
const PACKED = new Set(['.woff2', '.woff'])                          // already compressed

/** Every address the server answers with a file, such as "/" or "/assets/game-1a2b.js". */
export function readSite(dir) {
  const site = new Map()
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue
    const file = join(entry.parentPath, entry.name)
    const kind = extname(entry.name)
    if (!entry.isFile() || !TYPES[kind]) throw new Error(`Unexpected file in the build: ${file}`)
    const path = `/${file.slice(join(dir, '/').length).replaceAll('\\', '/')}`
    const body = readFileSync(file)
    const bodies = { identity: body }
    if (!PACKED.has(kind)) {
      bodies.gzip = gzipSync(body, { level: 9 })
      bodies.br = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } })
    }
    const item = {
      type: TYPES[kind], bodies, tag: createHash('sha256').update(body).digest('base64url').slice(0, 22),
      // Names in assets/ change with their content, so browsers may keep them. "private" keeps every file out of the
      // caches on the way, which would go on sending the game after its closing date and past the hourly limits.
      cache: path.startsWith('/assets/') ? 'private, max-age=31536000, immutable' : 'private, no-cache',
    }
    site.set(path === '/index.html' ? '/' : path, item)
  }
  if (!site.has('/')) throw new Error(`No index.html in ${dir}`)
  return site
}
