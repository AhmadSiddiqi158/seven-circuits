// The iPhone app saves in the phone's settings store, which answers later than the game asks.
import test from 'node:test'
import assert from 'node:assert/strict'
import { phoneStorage } from '../src/state/phone-storage.ts'
import { createStore, KEY } from '../src/state/store.ts'
import { emptySave } from '../src/state/save.ts'

function phone(start: Record<string, string> = {}) {
  const kept = new Map(Object.entries(start))
  const log: string[] = []
  const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
  let slow = 8, broken = false
  return {
    kept, log, breakIt: (now: boolean) => { broken = now },
    it: {
      get: async ({ key }: { key: string }) => { if (broken) throw new Error('locked'); return { value: kept.get(key) ?? null } },
      set: async ({ key, value }: { key: string; value: string }) => { await later(slow -= 2); if (broken) throw new Error('full'); kept.set(key, value); log.push(value) }, // each faster than the last
      remove: async ({ key }: { key: string }) => { kept.delete(key) },
    },
    settle: () => later(60),
  }
}

test('progress is kept on the phone, and is there the next time', async () => {
  const p = phone()
  const store = createStore(await phoneStorage(p.it))
  assert.equal(store.notice, null)
  assert.equal(store.save({ ...emptySave(), pilgrim: 'nadia' }), true)
  await p.settle()
  assert.equal(createStore(await phoneStorage(p.it)).load().pilgrim, 'nadia')
})

test('saves arrive in the order they were made', async () => {
  const p = phone(), box = (await phoneStorage(p.it))()
  for (const v of ['1', '2', '3']) box.setItem(KEY, v)
  assert.equal(box.getItem(KEY), '3')
  await p.settle()
  assert.deepEqual(p.log, ['1', '2', '3'])
})

test('when the phone cannot be read, saved progress is not written over', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const saved = JSON.stringify({ ...emptySave(), pilgrim: 'nadia' })
  const p = phone({ [KEY]: saved })
  p.breakIt(true)
  const store = createStore(await phoneStorage(p.it))
  p.breakIt(false)
  assert.equal(store.notice, 'blocked')
  assert.equal(store.save(emptySave()), false)
  await p.settle()
  assert.equal(p.kept.get(KEY), saved)
})

test('one failed save does not stop the next', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const p = phone(), box = (await phoneStorage(p.it))()
  p.breakIt(true); box.setItem(KEY, 'lost'); await p.settle()
  p.breakIt(false); box.setItem(KEY, 'kept'); await p.settle()
  assert.equal(p.kept.get(KEY), 'kept')
})
