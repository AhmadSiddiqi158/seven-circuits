import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { pages } from '../scripts/app-pages.mjs'
import { EMAIL, PAGES } from '../src/app-info.ts'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('the pages for privacy and support are the newest ones, and load nothing from elsewhere', () => {
  for (const [name, page] of Object.entries(pages)) {
    assert.equal(read(`docs/pages/${name}`), page, `${name} is old: npm run app:pages`)
    assert.ok(page.includes(`mailto:${EMAIL}`))
    assert.doesNotMatch(page, /<script|(src|href)="https?:/)
  }
})

test('the address of the two pages is empty, or a full one without a slash at the end', () => {
  assert.match(PAGES, /^(https:\/\/[^\s/]+(\/[^\s/]+)*)?$/)
})

test('About and the README say that no scholar has reviewed the content', () => {
  for (const file of ['src/ui/about.ts', 'README.md']) assert.match(read(file), /not been reviewed by a scholar/)
})
