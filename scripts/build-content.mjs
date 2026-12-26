// Turns docs/content.md into src/content/content.json, so religious text lives in one place.
// Run: npm run content
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
export const jsonPath = fileURLToPath(new URL('src/content/content.json', root))

const plain = (text) =>
  text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()

/** "- **Name:** value" lines, keyed by lower-case name. */
function fields(body) {
  const out = {}
  for (const [, name, value] of body.matchAll(/^- \*\*([^*]+):\*\* (.+)$/gm)) {
    out[name.toLowerCase()] = plain(value)
  }
  return out
}

function duaStatus(status) {
  if (/^Verified, companion/.test(status)) return 'companion'
  if (/^Verified/.test(status)) return 'verified'
  if (/^Still being checked/.test(status)) return 'checking'
  throw new Error(`Unknown dua status: ${status}`)
}

/** Some duas are too long for the film, which then shows a first part of whole phrases. */
function filmPart(text) {
  if (!text) return null
  const [, phrases, sentences] = /first (\d+) phrases, .*first (\d+) sentences/.exec(text)
  return { phrases: Number(phrases), sentences: Number(sentences) }
}

/** The rows of the table under a heading, as lists of cells. */
function table(md, heading) {
  const part = md.split(`### ${heading}\n`)[1].split(/\n##/)[0]
  return [...part.matchAll(/^\| ([A-Z]\d+ \|.+) \|$/gm)].map((m) => m[1].split('|').map((cell) => cell.trim()))
}
/** "Kamal: Hello. / Noor: Hi!" */
const lines = (text) => text.split(' / ').map((line) => {
  const [, who, says] = /^(\w+): (.+)$/.exec(line)
  return { who, says: plain(says) }
})
const people = (md) => Object.fromEntries(table(md, 'People to meet').map(([id, step, who, says, question, answers, right, hint, end]) => [id, {
  id, step, who, says: lines(says), end: lines(end),
  ask: question ? { question: plain(question), answers: answers.split(' / ').map((a) => ({ text: plain(a), right: a.startsWith('**') })), right: plain(right), hint: plain(hint) } : null,
}]))
const places = (md) => Object.fromEntries(table(md, 'Places to look at').map(([id, step, title, text, source]) => [id, { id, step, title: plain(title), text: plain(text), source: plain(source) }]))

export function buildContent() {
  const md = readFileSync(new URL('docs/content.md', root), 'utf8')
  const entries = [...md.matchAll(/^### ([A-Z]\d\d?) ([^\n]+)\n([\s\S]*?)(?=^#{2,3} |(?![\s\S]))/gm)]

  const duas = {}
  const steps = {}
  for (const [, id, title, body] of entries) {
    const f = fields(body)
    if (id.startsWith('D')) {
      const status = duaStatus(f.status)
      const base = { id, title: plain(title), status, statusNote: f.status }
      // Text that is not verified never reaches the app.
      duas[id] = status === 'checking' ? base : {
        ...base,
        arabic: [...body.matchAll(/^> (.+)$/gm)].map((m) => m[1].trim()),
        say: f.say, meaning: f.meaning, source: f.source,
        how: f.how ?? null, film: filmPart(f['in the film']), stops: f['when it stops'] ?? null, note: f.note ?? null,
      }
    } else {
      const ids = (text) => (text ?? '').match(/[A-Z]\d\d?/g) ?? []
      steps[id] = {
        id, title: plain(title), place: f.place, do: f.do, child: f.child,
        duas: ids(f.duas), steps: ids(f.steps), none: f.none ?? null, count: f.count ?? null,
        way: f.way ?? null, level: f.level ?? null, women: f.women ?? null, men: f.men ?? null,
        schools: f.schools ?? null, story: f.story ?? null, choice: f.choice ?? null, note: f.note ?? null,
      }
    }
  }

  const noneTable = md.split('### Where no specific dua is established')[1].split('\n### ')[0]
  const none = {}
  for (const [, place, says, basis] of noneTable.matchAll(/^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)) {
    if (place !== 'Place' && !place.startsWith('--')) none[plain(place)] = { says: plain(says), basis: plain(basis) }
  }

  return { duas, steps, none, people: people(md), places: places(md) }
}

export const serialise = (content) => JSON.stringify(content, null, 2) + '\n'

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const content = buildContent()
  writeFileSync(jsonPath, serialise(content))
  console.log(`${Object.keys(content.duas).length} duas, ${Object.keys(content.steps).length} steps, ${Object.keys(content.none).length} places with no set dua`)
}
