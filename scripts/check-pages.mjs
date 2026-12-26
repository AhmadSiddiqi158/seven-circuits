// Before a version for the App Store: the support and privacy pages must be online and say what the app says.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { EMAIL, PAGES } from '../src/app-info.ts'
import { pages } from './app-pages.mjs'

// An earlier store version, still in the Xcode project, must not be used if this check stops. Xcode looks for this mark.
const built = new URL('../ios/App/App/public/index.html', import.meta.url)
if (existsSync(built)) writeFileSync(built, readFileSync(built, 'utf8').replace(/<meta name="store-pages"[^>]*>/, ''))

const stop = (why) => { console.error(`Not ready for the App Store: ${why}`); process.exit(1) }
if (!PAGES) stop('the two pages have no address yet. Put them online, then fill in PAGES in src/app-info.ts.')
if (!/^https:\/\/[^/\s]+(\/[^\s?#]*[^/\s?#])?$/.test(PAGES)) stop(`PAGES must start with https:// and have no slash at the end: ${PAGES}`)
for (const [name, mine] of Object.entries(pages)) {
  const address = `${PAGES}/${name === 'index.html' ? '' : name}`
  const answer = await fetch(address, { signal: AbortSignal.timeout(15000) }).catch((error) => stop(`${address} does not open (${error.message})`))
  if (!answer.ok) stop(`${address} answers ${answer.status}`)
  const text = await answer.text()
  if (!text.includes(EMAIL)) stop(`${address} is not our page`)
  if (text.trim() !== mine.trim()) stop(`${address} is not the newest text. Run npm run app:pages and put the pages online again.`)
}
console.log(`Both pages are online at ${PAGES}`)
