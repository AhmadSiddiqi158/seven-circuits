// The Back button goes up one screen, and leaves the app only from the start.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createBack } from '../src/state/back.ts'

/** A browser history that moves at once, as real ones do a moment later. */
function browser() {
  let entries: unknown[] = [null], at = 0, left = false
  const past = {
    get state() { return entries[at] },
    pushState(state: unknown) { entries = [...entries.slice(0, at + 1), state]; at++ },
    go(by = 0) { if (at + by < 0) left = true; else { at = Math.min(at + by, entries.length - 1); back.moved() } },
  }
  let back = createBack(past)
  let screen = ''
  const home = (): void => { screen = 'home'; back.at(0) }
  const map = (): void => { screen = 'map'; back.at(1, home) }
  const step = (): void => { screen = 'step'; back.at(2, map) }
  return {
    home, map, step, press: () => past.go(-1), forward: () => past.go(1), reload: () => { back = createBack(past); home() },
    screen: () => screen, left: () => left, at: () => at,
  }
}

test('Back goes from a step to its map, to the start, and then leaves', () => {
  const b = browser()
  b.home(); b.map(); b.step(); b.step()
  b.press(); assert.equal(b.screen(), 'map')
  b.press(); assert.equal(b.screen(), 'home')
  assert.equal(b.left(), false)
  b.press(); assert.equal(b.left(), true)
})
test('a step opened straight from the start still goes back to its map', () => {
  const b = browser()
  b.home(); b.step()
  b.press(); assert.equal(b.screen(), 'map')
  b.press(); assert.equal(b.screen(), 'home')
})
test('the app\'s own buttons leave no extra Back presses behind', () => {
  const b = browser()
  b.home(); b.map(); b.step(); b.map(); b.home()
  assert.equal(b.at(), 0)
  b.press(); assert.equal(b.left(), true)
})
test('Forward shows nothing old, and a reload begins again at the start', () => {
  const b = browser()
  b.home(); b.map(); b.step(); b.press(); b.forward()
  assert.equal(b.screen(), 'map')
  assert.equal(b.at(), 1)
  b.step(); b.reload()
  assert.equal(b.screen(), 'home')
  assert.equal(b.at(), 0)
})
