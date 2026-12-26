import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceCircuits, angleAt, startCircuits, type CircuitState } from '../src/rites/circuits.ts'

const LINE = 0.7
const TURN = Math.PI * 2
/** Walks by a signed amount of turn in small steps, with optional jitter. */
function walk(s: CircuitState, turns: number, jitter = 0): CircuitState {
  const steps = Math.max(1, Math.ceil(Math.abs(turns) * 200))
  const from = s.angle
  for (let i = 1; i <= steps; i++) {
    const wobble = i === steps ? 0 : Math.sin(i * 12.9) * jitter
    s = advanceCircuits(s, from + (turns * TURN * i) / steps + wobble)
  }
  return s
}
const begin = () => startCircuits(LINE, LINE)

test('angles grow anticlockwise seen from above', () => {
  assert.ok(angleAt(0, -1) > angleAt(1, 0))
})
test('seven anticlockwise circuits count as seven, and no more', () => {
  assert.equal(walk(begin(), 6.98).count, 6)
  assert.equal(walk(begin(), 7.01).count, 7)
  assert.equal(walk(begin(), 9).count, 7)
})
test('a circuit does not count just before the line', () => {
  assert.equal(walk(begin(), 0.99).count, 0)
  assert.equal(walk(begin(), 1.005).count, 1)
})
test('starting slightly either side of the line still needs a full turn past it', () => {
  assert.equal(walk(startCircuits(LINE - 0.1, LINE), 1).count, 0)
  assert.equal(walk(startCircuits(LINE - 0.1, LINE), 1.02).count, 1)
})
test('clockwise walking never counts', () => {
  const s = walk(begin(), -5)
  assert.equal(s.count, 0)
  assert.ok(s.backwards > 0)
})
test('half a turn the wrong way does not shorten the next circuit', () => {
  const s = walk(begin(), -0.5)
  assert.equal(walk(s, 0.6).count, 0)
  assert.equal(walk(s, 1.51).count, 1)
})
test('stepping back and forth over the line adds nothing', () => {
  let s = begin()
  for (let i = 0; i < 50; i++) s = walk(walk(s, 0.03), -0.03)
  assert.equal(s.count, 0)
  s = walk(s, 1.01)
  for (let i = 0; i < 50; i++) s = walk(walk(s, -0.05), 0.05)
  assert.equal(s.count, 1)
})
test('jitter does not change the count', () => {
  assert.equal(walk(begin(), 3.01, 0.05).count, 3)
})
