// A browser is counted once, and not at all when it asks for that.
import test from 'node:test'
import assert from 'node:assert/strict'
import { countVisit, type VisitBrowser } from '../src/state/visit.ts'

function browser(signals: VisitBrowser['signals'] = {}) {
  const box = new Map<string, string>()
  const sent: string[] = []
  let ids = 0, online = true
  const it: VisitBrowser = {
    storage: () => ({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, v), removeItem: (k) => void box.delete(k) }),
    signals, newId: () => `id-${++ids}`,
    send: async (body) => { sent.push(body); if (!online) throw new Error('offline'); return { ok: true } },
  }
  return { it, box, sent, online: (now: boolean) => { online = now } }
}

test('ten visits are sent once, and the ID is then forgotten', async () => {
  const b = browser()
  for (let i = 0; i < 10; i++) await countVisit(b.it)
  assert.deepEqual(b.sent, ['{"id":"id-1"}'])
  assert.deepEqual([...b.box.values()], ['counted'])
})

test('a visit that did not arrive is tried again with the same ID', async () => {
  const b = browser()
  b.online(false); await countVisit(b.it)
  b.online(true); await countVisit(b.it); await countVisit(b.it)
  assert.deepEqual(b.sent, ['{"id":"id-1"}', '{"id":"id-1"}'])
})

test('Do Not Track and Global Privacy Control send and keep nothing', async () => {
  for (const signals of [{ doNotTrack: '1' }, { globalPrivacyControl: true }]) {
    const b = browser(signals)
    await countVisit(b.it)
    assert.equal(b.sent.length + b.box.size, 0)
  }
})

test('with storage blocked nothing is sent, because it would count every time', async () => {
  const b = browser()
  await countVisit({ ...b.it, storage: () => { throw new Error('blocked') } })
  assert.equal(b.sent.length, 0)
})
