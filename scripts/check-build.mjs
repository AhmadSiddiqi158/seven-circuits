// Checks dist/ (the website) or dist-app/ (the iPhone app) after a build: no outside addresses, no test controls, no risky HTML, and size within budget.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { EMAIL, PAGES, POLICY } from '../src/app-info.ts'

const DIR = process.argv[2] ?? 'dist'
const IN_APP = DIR === 'dist-app'
const LIMIT_JS_KB = 250
// Addresses that are only names or help text inside libraries and are never requested.
const HARMLESS = [/^http:\/\/www\.w3\.org\//, /^https?:\/\/(github\.com|threejs\.org|jcgt\.org|en\.wikipedia\.org)\//, /^https:\/\/tanzil\.net$/]

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]))
const all = files(DIR)
const problems = []
let js = 0
let firstJs = 0 // menus, engine and one place: what the first step needs
let first = 0
for (const file of all) {
  const body = readFileSync(file)
  if (/\.(js|css|html)$/.test(file)) {
    const text = body.toString('utf8')
    for (const [url] of text.matchAll(/https?:\/\/[^\s"'`)\\<>]+/g)) if (!HARMLESS.some((ok) => ok.test(url)) && !(IN_APP && PAGES && url.startsWith(PAGES))) problems.push(`${file}: outside address ${url}`)
    if (text.includes('__game') || text.includes('__demo')) problems.push(`${file}: contains test controls`)
    if (/\bstyle="/.test(text) && file.endsWith('.html')) problems.push(`${file}: inline style`)
  }
  if (!/\.(js|css|html|svg|txt|woff2?)$/.test(file)) problems.push(`${file}: not a kind of file the server sends`)
  if (file.endsWith('.js')) {
    js += gzipSync(body).length
    if (/\/(index|game|haram)-/.test(file)) firstJs += gzipSync(body).length
  }
  first += /\.(js|css|html)$/.test(file) ? gzipSync(body).length : /\.woff2?$/.test(file) ? 0 : statSync(file).size
}
const fonts = all.filter((f) => f.endsWith('.woff2')).reduce((n, f) => n + statSync(f).size, 0)
if (firstJs > LIMIT_JS_KB * 1024) problems.push(`JavaScript for the first step is ${(firstJs / 1024).toFixed(0)} kB compressed, over ${LIMIT_JS_KB} kB`)
if (!readFileSync(join(DIR, 'index.html'), 'utf8').includes('Content-Security-Policy')) problems.push('no Content-Security-Policy')
// Each version leaves out what belongs to the other.
const code = all.filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8')).join('\n')
if (IN_APP && /learn-umrah-hajj-visit|Counting visitors/.test(code)) problems.push('the app contains the visitor count')
if (!IN_APP && (/Capacitor/.test(code) || code.includes(EMAIL) || code.includes(POLICY[0].text[0]))) problems.push('the website contains the app’s code')
if (IN_APP && !(code.includes(EMAIL) && code.includes(POLICY[0].text[0]))) problems.push('the app has no privacy policy or contact')
console.log(`${all.length} files, JavaScript ${(js / 1024).toFixed(0)} kB compressed (${(firstJs / 1024).toFixed(0)} kB for the first step), everything ${((first + fonts) / 1024).toFixed(0)} kB`)
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('Build check passed')
