// Serves the built game and counts visits. Only Node's own modules, and nothing is written to disk.
import { createServer } from 'node:http'
import { createBucket, createBudget } from './limits.mjs'
import { BUSY, ENDED, NOTICE_POLICY } from './notice.mjs'
import { HEADERS } from './policy.mjs'

const HTML = 'text/html; charset=utf-8'
const VISIT_BYTES = 64                                                // {"id":"…"} with a UUID is 45
const VISIT = /^\{"id":"([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})"\}$/

/** At the most, for each running copy. A first visit is about 30 requests and 0.5 MB. */
export const LIMITS = { visits: { burst: 100, perSecond: 1 }, requestsPerHour: 150_000, bytesPerHour: 512 * 1024 * 1024, refusalDelay: 2000 }

/**
 * `publicHost` is the address people should use, such as example.web.app. Without it, any address is served.
 * @param {{ site: Map<string, any>, closesAt: number, publicHost?: string, log(line: object): void, now?: () => number, limits?: Partial<typeof LIMITS> }} options
 */
export function createGameServer({ site, closesAt, publicHost = '', log, now = Date.now, limits: changed }) {
  if (!Number.isFinite(closesAt)) throw new Error('The closing date is missing or not a date')
  const limits = { ...LIMITS, ...changed }
  const visits = createBucket({ ...limits.visits, now })
  const requests = createBudget({ perHour: limits.requestsPerHour, now })
  const bytes = createBudget({ perHour: limits.bytesPerHour, now })
  const warned = new Map()
  const held = new Set()                                             // connections waiting for a slow refusal

  function send(req, res, status, { type, body, ...headers } = {}) {
    bytes.spend((req.method === 'HEAD' ? 0 : body?.length ?? 0) + 1000)     // and about 1 kB of headers
    res.writeHead(status, {
      ...HEADERS, 'Cache-Control': 'no-store', ...headers,
      ...(type ? { 'Content-Type': type } : {}), ...(status === 204 || status === 304 ? {} : { 'Content-Length': body?.length ?? 0 }),
    })
    res.end(req.method === 'HEAD' ? undefined : body)
  }
  const refuse = (req, res, status, headers) => send(req, res, status, { type: 'text/plain; charset=utf-8', body: Buffer.from('Not available\n'), ...headers })
  const notice = (req, res, status, body, headers) => send(req, res, status, { type: HTML, body, 'Content-Security-Policy': NOTICE_POLICY, ...headers })

  /** At most one line a minute for each message, so that a flood cannot fill the logs. */
  function warn(message) {
    if (now() - (warned.get(message) ?? -Infinity) < 60_000) return
    warned.set(message, now())
    log({ severity: 'WARNING', message })
  }

  function file(req, res, item) {
    const accepted = String(req.headers['accept-encoding'] ?? '').split(',').map((part) => part.trim())
    const coding = ['br', 'gzip'].find((name) => item.bodies[name] && accepted.some((part) => part === name || (part.startsWith(`${name};`) && !/;\s*q=0(\.0*)?$/.test(part)))) ?? 'identity'
    const tag = `"${item.tag}-${coding}"`
    const headers = { 'Cache-Control': item.cache, ETag: tag, Vary: 'Accept-Encoding' }
    if (req.headers['if-none-match'] === tag) return send(req, res, 304, headers)
    send(req, res, 200, { ...headers, type: item.type, body: item.bodies[coding], ...(coding === 'identity' ? {} : { 'Content-Encoding': coding }) })
  }

  function visit(req, res) {
    const { headers } = req
    const stop = (status, more) => refuse(req, res, status, { Connection: 'close', ...more })
    if (headers['content-type'] !== 'application/json') return stop(415)
    if (headers['transfer-encoding'] || !/^\d{1,9}$/.test(headers['content-length'] ?? '')) return stop(411)
    if (Number(headers['content-length']) > VISIT_BYTES) return stop(413)
    // Browsers say where a request comes from. Another website cannot add visits through its own visitors.
    if ((headers['sec-fetch-site'] ?? 'same-origin') !== 'same-origin') return stop(403)
    if (headers.origin !== undefined && headers.origin !== `https://${publicHost}` && (publicHost || !sameHost(headers.origin, headers.host))) return stop(403)
    const parts = []
    req.on('data', (part) => parts.push(part))
    req.on('error', () => {})
    req.on('end', () => {
      const id = VISIT.exec(Buffer.concat(parts).toString('latin1'))?.[1]
      if (!id) return stop(400)
      if (now() >= closesAt) return stop(410)
      if (headers.dnt === '1' || headers['sec-gpc'] === '1') return send(req, res, 204)   // asked not to be counted
      if (!visits.take()) { warn('Visits refused: too many at once'); return stop(429, { 'Retry-After': '60' }) }
      log({ severity: 'INFO', message: 'visit', visit: id })
      send(req, res, 204)
    })
  }

  function answer(req, res) {
    const path = req.url.split('?', 1)[0]                              // shared links often gain a "?…", which changes nothing here
    const read = req.method === 'GET' || req.method === 'HEAD'
    const ended = now() >= closesAt
    requests.spend(1)
    if (requests.spent || bytes.spent) {
      warn('Requests refused: the hourly limit is reached')
      // Slow to answer, so that a flood gets fewer (billed) requests in. One wait for each connection, and not too many
      // together: every wait holds memory.
      const { socket } = req
      if (held.has(socket)) return void socket.destroy()
      const no = () => notice(req, res, 503, BUSY, { 'Retry-After': '1800', Connection: 'close' })
      if (held.size >= 200) return no()
      held.add(socket)
      const timer = setTimeout(no, limits.refusalDelay)
      socket.once('close', () => { clearTimeout(timer); held.delete(socket) })
      return
    }
    if (ended) return read ? notice(req, res, 410, ENDED) : refuse(req, res, 410, { Connection: 'close' })
    // A service in front of this one names the address it was asked for. Storage is separate for each address, so somebody who used
    // both would be counted twice. A caller can fake this header, and gains only the game they could open anyway.
    const elsewhere = publicHost !== '' && req.headers['x-forwarded-host'] !== publicHost
    if (elsewhere) return read && path === '/' ? send(req, res, 302, { Location: `https://${publicHost}/` }) : refuse(req, res, 404, { Connection: 'close' })
    if (path === '/visit') return req.method === 'POST' ? visit(req, res) : refuse(req, res, 405, { Allow: 'POST', Connection: 'close' })
    if (!read) return refuse(req, res, 405, { Allow: 'GET, HEAD', Connection: 'close' })
    const item = site.get(path)
    if (item) file(req, res, item)
    else refuse(req, res, 404)
  }

  const server = createServer({
    maxHeaderSize: 16 * 1024, headersTimeout: 5000, requestTimeout: 10_000, connectionsCheckingInterval: 2000,
    keepAliveTimeout: 620_000,                                        // longer than Google's front end keeps a connection
  }, (req, res) => {
    try { answer(req, res) } catch {
      log({ severity: 'ERROR', message: 'A request failed' })          // the visitor learns nothing about why
      if (res.headersSent) res.destroy(); else refuse(req, res, 500, { Connection: 'close' })
    }
  })
  server.maxConnections = 1000
  server.maxHeadersCount = 100
  server.on('clientError', (_, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); else socket.destroy() })
  server.on('checkExpectation', (req, res) => refuse(req, res, 417, { Connection: 'close' }))
  return server
}

function sameHost(origin, host) {
  try { return new URL(origin).host === host } catch { return false }
}
