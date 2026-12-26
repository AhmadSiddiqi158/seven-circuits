// The public server: only the built files, one kind of visit, and limits.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createGameServer } from '../server/server.mjs'
import { readSite } from '../server/site.mjs'
import { countVisitors } from '../scripts/visitors.mjs'

const ID = '0b0e7a52-5d0c-4c5e-9f3a-3f1c2b7a9d10'
const dir = mkdtempSync(join(tmpdir(), 'site-'))
mkdirSync(join(dir, 'assets'))
writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Game</title>')
writeFileSync(join(dir, 'assets', 'game-1a.js'), 'export const a = 1\n'.repeat(50))
writeFileSync(join(dir, '..', 'outside.txt'), 'secret')

async function serve(t, options = {}) {
  const lines = []
  const clock = { now: 1000 }
  const server = createGameServer({ site: readSite(dir), closesAt: 1e9, log: (line) => lines.push(line), now: () => clock.now, limits: { refusalDelay: 0 }, ...options })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => { server.closeAllConnections(); server.close() })
  const { port } = server.address()
  const ask = (path, { method = 'GET', headers = {}, body } = {}) => new Promise((done, fail) => {
    const req = request({ port, host: '127.0.0.1', path, method, headers }, (res) => {
      const parts = []
      res.on('data', (part) => parts.push(part)).on('end', () => done({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) }))
    }).on('error', fail)
    req.end(body)
  })
  const visit = (body = JSON.stringify({ id: ID }), headers = {}) => ask('/visit', { method: 'POST', body, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), ...headers } })
  const raw = (text) => new Promise((done) => { let all = ''; const s = connect(port, '127.0.0.1', () => s.write(text)); s.on('data', (d) => { all += d }).on('close', () => done(all)).on('error', () => done(all)) })
  return { ask, visit, raw, lines, clock }
}

test('sends the page and its files with the safety headers', async (t) => {
  const { ask } = await serve(t)
  const page = await ask('/?fbclid=1')
  assert.equal(page.status, 200)
  assert.match(page.headers['content-security-policy'], /default-src 'none'.*frame-ancestors 'none'/)
  assert.match(page.headers['strict-transport-security'], /max-age=\d{8}/)
  assert.equal(page.headers['x-content-type-options'], 'nosniff')
  assert.equal(page.headers['referrer-policy'], 'no-referrer')
  assert.match(page.headers['permissions-policy'], /camera=\(\).*screen-wake-lock=\(self\)/)
  assert.equal(page.headers['cache-control'], 'private, no-cache')
  assert.equal(page.headers['x-powered-by'], undefined)
  const script = await ask('/assets/game-1a.js', { headers: { 'accept-encoding': 'gzip' } })
  assert.match(script.headers['cache-control'], /^private, .*immutable/)
  assert.match(gunzipSync(script.body).toString(), /^export const a/)
  assert.equal((await ask('/assets/game-1a.js', { headers: { 'accept-encoding': 'gzip', 'if-none-match': script.headers.etag } })).status, 304)
  assert.equal((await ask('/assets/game-1a.js', { headers: { 'accept-encoding': 'br;q=0, gzip;q=0.0' } })).headers['content-encoding'], undefined)
  assert.equal((await ask('/', { method: 'HEAD' })).body.length, 0)
})

test('sends nothing but the listed files', async (t) => {
  const { ask, raw } = await serve(t)
  for (const path of ['/../outside.txt', '/..%2foutside.txt', '/%2e%2e/outside.txt', '/assets/../index.html', '//index.html', '/index.html', '/assets', '/assets/', '/.env', '/server/main.mjs', '/package.json', '/assets/game-1a.js%00', '/__proto__', '/constructor', '/ASSETS/game-1a.js']) {
    const answer = await ask(path)
    assert.equal(answer.status, 404, path)
    assert.equal(answer.body.toString(), 'Not available\n')
    assert.ok(answer.headers['content-security-policy'])
  }
  assert.match(await raw('GET http://example.com/ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n'), /^HTTP\/1.1 404/)
})

test('refuses other methods and broken requests', async (t) => {
  const { ask, raw } = await serve(t)
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'TRACE']) assert.equal((await ask('/', { method })).status, 405, method)
  assert.equal((await ask('/visit')).status, 405)
  assert.match(await raw('GET \\..\\outside.txt HTTP/1.1\r\nHost: x\r\n\r\n'), /^HTTP\/1.1 400/)
  assert.match(await raw('NONSENSE\r\n\r\n'), /^HTTP\/1.1 400/)
  assert.match(await raw(`GET / HTTP/1.1\r\nHost: x\r\nX: ${'a'.repeat(40_000)}\r\n\r\n`), /^HTTP\/1.1 4/)
  assert.match(await raw('POST /visit HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n'), /^HTTP\/1.1 400/)
})

test('counts a visit with one line that holds only the ID', async (t) => {
  const { visit, lines } = await serve(t)
  assert.equal((await visit()).status, 204)
  assert.deepEqual(lines, [{ severity: 'INFO', message: 'visit', visit: ID }])
})

test('takes only a well-formed visit from its own page', async (t) => {
  const { ask, visit, lines } = await serve(t)
  for (const body of ['', '{}', 'x', `{"id":"${ID.toUpperCase()}"}`, `{"id":"${ID}","a":1}`, '{"id":"<script>"}', `{"id":"${ID.slice(1)}\n"}`, `[${ID}]`]) assert.equal((await visit(body)).status, 400, body)
  assert.equal((await visit('x'.repeat(65))).status, 413)
  assert.equal((await visit(undefined, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await visit(undefined, { origin: 'https://other.example' })).status, 403)
  assert.equal((await visit(undefined, { origin: 'null' })).status, 403)
  assert.equal((await visit(undefined, { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await ask('/visit', { method: 'POST', headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' }, body: '{}' })).status, 411)
  assert.deepEqual(lines, [])
})

test('does not count anyone who asks not to be tracked', async (t) => {
  const { visit, lines } = await serve(t)
  assert.equal((await visit(undefined, { dnt: '1' })).status, 204)
  assert.equal((await visit(undefined, { 'sec-gpc': '1' })).status, 204)
  assert.deepEqual(lines, [])
})

test('behind the public address, the other address only sends people on', async (t) => {
  const { ask, visit, lines } = await serve(t, { publicHost: 'game.example' })
  const through = { 'x-forwarded-host': 'game.example' }
  const direct = await ask('/')
  assert.equal(direct.status, 302)
  assert.equal(direct.headers.location, 'https://game.example/')
  assert.equal(direct.headers['cache-control'], 'no-store')
  assert.equal((await ask('/assets/game-1a.js')).status, 404)
  assert.equal((await visit()).status, 404)
  assert.equal((await ask('/', { headers: through })).status, 200)
  assert.equal((await visit(undefined, { ...through, origin: 'https://other.example' })).status, 403)
  assert.equal((await visit(undefined, { ...through, origin: 'http://127.0.0.1' })).status, 403)
  assert.deepEqual(lines, [])
  assert.equal((await visit(undefined, { ...through, origin: 'https://game.example' })).status, 204)
  assert.equal(lines.length, 1)
})

test('no answer may be kept by a cache on the way', async (t) => {
  const { ask, visit, clock } = await serve(t)
  const all = [await ask('/'), await ask('/assets/game-1a.js'), await ask('/nothing'), await ask('/visit'), await visit(), await visit('x')]
  clock.now = 1e9
  all.push(await ask('/'), await ask('/assets/game-1a.js'))
  for (const answer of all) assert.match(answer.headers['cache-control'], /^(private|no-store)/)
})

test('a flood of visits is cut off, and warned about once a minute', async (t) => {
  const { visit, lines, clock } = await serve(t, { limits: { visits: { burst: 3, perSecond: 1 } } })
  const statuses = []
  for (let i = 0; i < 6; i++) statuses.push((await visit()).status)
  assert.deepEqual(statuses, [204, 204, 204, 429, 429, 429])
  assert.equal(lines.filter((line) => line.severity === 'WARNING').length, 1)
  clock.now += 2000
  assert.equal((await visit()).status, 204)
})

test('the hourly limits stop the costs and then lift', async (t) => {
  for (const limits of [{ requestsPerHour: 4 }, { bytesPerHour: 3500 }]) {
    const { ask, clock } = await serve(t, { limits: { refusalDelay: 0, ...limits } })
    const statuses = []
    for (let i = 0; i < 5; i++) statuses.push((await ask('/')).status)
    assert.equal(statuses[0], 200)
    assert.equal(statuses[4], 503)
    assert.match((await ask('/')).body.toString(), /Very busy/)
    clock.now += 3600_000
    assert.equal((await ask('/')).status, 200)
  }
})

test('many requests on one connection cannot pile up behind the limit', async (t) => {
  const { raw, ask } = await serve(t, { limits: { requestsPerHour: 1, refusalDelay: 50 } })
  assert.equal(await raw('GET / HTTP/1.1\r\nHost: x\r\n\r\n'.repeat(1000)), '')
  assert.equal((await ask('/')).status, 503)
})

test('after the closing date only the ended page is sent', async (t) => {
  const { ask, visit, lines, clock } = await serve(t)
  clock.now = 1e9
  for (const path of ['/', '/assets/game-1a.js', '/anything']) {
    const answer = await ask(path)
    assert.equal(answer.status, 410)
    assert.match(answer.body.toString(), /This has ended/)
  }
  assert.equal((await visit()).status, 410)
  assert.deepEqual(lines, [])
  assert.throws(() => createGameServer({ site: new Map(), closesAt: Date.parse(''), log() {} }), /closing date/)
})

test('the count takes each ID once, on the day it first came', () => {
  const day = (n) => `2026-12-${n}T17:00:00Z`
  assert.deepEqual(countVisitors([[day(25), 'a'], [day(24), 'a'], [day(24), 'b'], [day(26), 'c'], ['bad', 'd'], [day(24), '']]), { total: 3, days: [['2026-12-24', 2], ['2026-12-26', 1]] })
})
