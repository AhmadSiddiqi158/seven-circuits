import assert from 'node:assert/strict'
import test from 'node:test'
import { scaleFor } from '../src/text-size.ts'

test('the app follows the iPhone text size, up to twice as large, and never gets smaller than usual', () => {
  assert.equal(scaleFor(17, 390), 1)       // the standard setting
  assert.equal(scaleFor(14, 390), 1)       // the smallest
  assert.equal(scaleFor(23, 390), 1.35)    // the largest without the accessibility sizes
  assert.equal(scaleFor(53, 390), 2)       // the largest of all
  assert.equal(scaleFor(53, 320), 1.78)    // an iPhone SE with a zoomed display: the page stays 180 wide
})
