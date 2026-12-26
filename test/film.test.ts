// The clock of a film, and where the pilgrim is at each second of a shot.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { content, filmDua, type ShownDua } from '../src/content/index.ts'
import { overlaps } from '../src/engine/collision.ts'
import { actOf, latest, readingTime, timelineOf, type Shot } from '../src/film/film.ts'
import { createPlayer } from '../src/film/player.ts'
import { lensOf, trackOf } from '../src/film/track.ts'
import { FILMS } from '../src/film/shots.ts'
import { JOURNEYS, PLANS } from '../src/journey/plans.ts'
import type { PlaceMap } from '../src/types.ts'
import { map as haram } from '../src/world/haram/map.ts'

const shot = (id: string, step: string, over: Partial<Shot> = {}): Shot =>
  ({ id, step, act: 'x', seconds: 10, say: 'We walk.', walk: ['@0,0'], view: { angle: 180, far: 6, high: 3, aim: 1, fov: 50 }, ...over })
const film = timelineOf({ journey: 'umrah', shots: [shot('a', 'U1'), shot('b', 'U1'), shot('c', 'U2'), shot('d', 'U3')] })

test('a film is a line of shots, grouped by step', () => {
  assert.equal(film.seconds, 40)
  assert.deepEqual(film.steps.map((s) => [s.stepId, s.start, s.end, s.first]), [['U1', 0, 20, 0], ['U2', 20, 30, 2], ['U3', 30, 40, 3]])
})
test('a shot lasts long enough to read its words, however short it was planned', () => {
  const long = shot('x', 'U6', { seconds: 1, say: 'One two three four five.', dua: 'D11' })
  assert.ok(readingTime(long) > 20)
  assert.equal(timelineOf({ journey: 'umrah', shots: [long] }).seconds, readingTime(long))
  assert.equal(readingTime({ say: 'One two three, four: five six seven eight.' }), 4)
})
test('quick shots share the words of the first one, and together last long enough to read them', () => {
  const say = 'One two three four five six seven eight nine ten.'
  const { cuts, seconds } = timelineOf({ journey: 'umrah', shots: [shot('a', 'U3', { seconds: 1, say }), shot('b', 'U3', { seconds: 1, say: null }), shot('c', 'U3', { seconds: 1, say: null }), shot('d', 'U4')] })
  assert.deepEqual(cuts.map((c) => c.seconds), [1, 1, 2.75, 10])
  assert.equal(cuts[2]!.words.say, say)
  assert.equal(seconds, 14.75)
})
test('the clock plays, pauses, changes speed and stops at the end', () => {
  const p = createPlayer(film)
  p.tick(5); assert.equal(p.time, 0)
  p.play(); p.tick(5); p.setSpeed(1.5); p.tick(4); assert.equal(p.time, 11)
  assert.equal(p.cut.shot.id, 'b'); assert.equal(p.within, 1)
  p.pause(); p.tick(9); assert.equal(p.time, 11)
  p.play(); p.tick(60); assert.equal(p.ended, true); assert.equal(p.playing, false)
  p.play(); assert.equal(p.time, 0)
})
test('next and back move by whole steps', () => {
  const p = createPlayer(film)
  p.next(); assert.equal(p.time, 20)
  p.back(); assert.equal(p.time, 0)
  p.seek(27); p.back(); assert.equal(p.time, 20)
  p.seek(35); p.next(); assert.equal(p.ended, true)
  p.back(); assert.equal(p.time, 30)
  p.seek(-4); assert.equal(p.time, 0); p.seek(99); assert.equal(p.time, 40)
})
test('the last value set is the one that counts', () => {
  assert.equal(latest([[0, 'a'], [2, 'b']], 1.9), 'a')
  assert.equal(latest([[1, 'a']], 0.5), undefined)
  assert.equal(latest(undefined, 3), undefined)
})
test('tawaf in the film keeps the Kaaba on the left, and one circuit ends where it began', () => {
  const one = trackOf(shot('t', 'U3', { walk: { ring: [0, 1] }, pace: 10 }), haram)
  const begin = one.at(0), end = one.at(999)
  assert.ok(Math.hypot(begin.pos.x - end.pos.x, begin.pos.z - end.pos.z) < 0.05)
  for (let t = 0.5; t < one.metres / 10; t += 0.5) {
    const { pos, heading } = one.at(t)
    const left = { x: Math.sin(heading + Math.PI / 2), z: Math.cos(heading + Math.PI / 2) }
    assert.ok(left.x * -pos.x + left.z * -pos.z > 0, `at ${t} s`)
  }
})
test('a walk ends at its zone, facing the way the zone does, and never jumps', () => {
  const walk = trackOf(shot('w', 'U4', { walk: ['start', 'maqam'] }), haram)
  const { maqam } = haram.zones
  const end = walk.at(999)
  assert.ok(Math.hypot(end.pos.x - maqam!.x, end.pos.z - maqam!.z) < 0.01)
  assert.ok(Math.cos(end.heading - Math.atan2(maqam!.face!.x - maqam!.x, maqam!.face!.z - maqam!.z)) > 0.999)
  let was = walk.at(0).pos
  for (let t = 0; t < 30; t += 0.1) { const { pos } = walk.at(t); assert.ok(Math.hypot(pos.x - was.x, pos.z - was.z) < 0.2); was = pos }
})
test('camera angles go from the front round by the pilgrim\'s right', () => {
  const seen = (angle: number) => lensOf(shot('l', 'U1', { view: { angle, far: 5, high: 2, aim: 1, fov: 50 } }), { pos: { x: 0, z: 0 }, heading: Math.PI }, 0).from
  assert.ok(Math.abs(seen(0)[2] + 5) < 1e-6)                       // facing -z, so in front is -z
  assert.ok(Math.abs(seen(90)[0] - 5) < 1e-6)                      // and the right is +x
})

const PLACES: Record<string, PlaceMap> = Object.fromEntries(await Promise.all(
  ['miqat', 'lodging', 'haram', 'masaa', 'mina', 'arafat', 'muzdalifah', 'jamarat'].map(async (id) => [id, ((await import(`../src/world/${id}/map.ts`)) as { map: PlaceMap }).map] as const)))
const every = Object.values(FILMS).flatMap(({ shots }) => shots)

test('the films last as long as planned', () => {
  const length = (j: 'umrah' | 'hajj') => timelineOf(FILMS[j]).seconds
  assert.ok(Math.abs(length('umrah') - 280) < 5, `Umrah ${length('umrah')}`)
  assert.ok(Math.abs(length('hajj') - 315) < 5, `Hajj ${length('hajj')}`)
})
test('no shot had to be made longer to read its words: the lists already allow for them', () => {
  for (const film of Object.values(FILMS)) for (const { shot: s, seconds } of timelineOf(film).cuts) assert.ok(seconds - s.seconds < 0.51, `${s.id}: ${s.seconds} but needs ${seconds}`)
})
test('every step of each journey is in its film, in order, and the Hajj film sends the Umrah to its own', () => {
  assert.deepEqual(timelineOf(FILMS.umrah).steps.map((s) => s.stepId), JOURNEYS.umrah)
  assert.deepEqual(timelineOf(FILMS.hajj).steps.map((s) => s.stepId), JOURNEYS.hajj.filter((s) => !JOURNEYS.umrah.includes(s)))
})
test('every shot is somewhere real: no pilgrim walks or stands inside something solid', () => {
  for (const s of every) {
    const map = PLACES[actOf(s).place]!, track = trackOf(s, map)
    for (let t = 0; t <= s.seconds; t += 0.25) {
      const { pos } = track.at(t)
      assert.ok(!overlaps(pos, 0.2, map.colliders), `${s.id} at ${t} s: ${JSON.stringify(pos)}`)
    }
    if (s.throws) assert.ok(map.pillars?.[s.throws.pillar], s.id)
  }
})
test('each shot follows its own step, with only named changes of clothes', () => {
  for (const s of every) if (s.step !== 'H0') assert.equal(s.act.split('/')[0], s.step, s.id)
  assert.deepEqual(every.filter((s) => s.but).map((s) => s.id), ['u3', 'u37', 'h4'])
})
test('tawaf and sa\'i show every number in order, and nobody is faster than in play', () => {
  for (const film of Object.values(FILMS)) {
    const seen = new Map<string, number[]>()
    for (const s of film.shots) if (s.count) {
      const key = `${s.step} ${s.count.label}`
      seen.set(key, [...(seen.get(key) ?? []), ...s.count.done.map(([, n]) => n)])
    }
    for (const [key, numbers] of seen) {
      numbers.forEach((n, i) => { if (i) assert.ok(n - numbers[i - 1]! === 0 || n - numbers[i - 1]! === 1, `${key}: ${numbers}`) })
      assert.equal(numbers.at(-1), film.shots.find((s) => `${s.step} ${s.count?.label}` === key)!.count!.total, key)
    }
  }
  for (const s of every) assert.ok((s.pace ?? 0) <= 4.2, s.id)
})
test('the film shows duas word for word, and a part only as whole phrases of the full text', () => {
  for (const id of new Set(every.flatMap((s) => (s.dua ? [s.dua] : [])))) {
    const whole = content.duas[id] as ShownDua, shown = filmDua(id)
    assert.equal(shown.inPart, id === 'D11')
    if (!shown.inPart) { assert.deepEqual(shown.arabic, whole.arabic); continue }
    assert.ok(whole.arabic.join(' ').startsWith(`${shown.arabic[0]}،`) && whole.say.startsWith(`${shown.say},`) && whole.meaning.startsWith(shown.meaning))
    assert.match(shown.say, /qadīr$/)
    assert.match(shown.meaning, /do all things\.$/)
  }
})
test('no Arabic is written in the code', () => {
  for (const dir of ['film', 'extras']) {
    const root = new URL(`../src/${dir}/`, import.meta.url)
    if (existsSync(root)) for (const file of readdirSync(root)) assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), /[\u0621-\u0652]/, file)
  }
})


/** The reading rule, worked out from content.json without the film's own code. */
const countWords = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
function ruleSeconds(say: string, id: string | null): number {
  let seconds = say ? 1 + countWords(say) * 0.375 : 0
  const d = id ? (content.duas[id] as ShownDua) : null
  if (!d) return seconds
  let arabic = d.arabic.join(' '), meaning = d.meaning
  if (d.film) {
    arabic = arabic.split('\u060c').slice(0, d.film.phrases).join(' ')
    meaning = meaning.split(/(?<=\.) /).slice(0, d.film.sentences).join(' ')
  }
  return seconds + 1.5 + countWords(arabic) * 0.6 + countWords(meaning) * 0.375
}

/** createWatch with everything it touches in the browser stood in for. */
async function watching(journey: 'umrah' | 'hajj', wait = false) {
  const { createWatch } = await import('../src/film/watch.ts')
  const listeners = new Set<() => void>()
  const doc = { hidden: false, body: {}, addEventListener: (_: string, f: () => void) => listeners.add(f), removeEventListener: (_: string, f: () => void) => listeners.delete(f) }
  const locks: { released: boolean }[] = []
  const pending: (() => void)[] = []
  const wakeLock = { request: () => new Promise((done) => pending.push(() => {
    const lock = { released: false, release: async () => { lock.released = true } }
    locks.push(lock)
    done(lock)
  })) }
  for (const [name, value] of Object.entries({
    document: doc, navigator: { wakeLock }, ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  })) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  const timeline = timelineOf(FILMS[journey])
  const seen: string[] = []
  const last = { playing: false, held: false, ended: false }
  let ends = 0
  const watch = createWatch({
    timeline, from: 0, calm: () => true, wait: () => wait, onEnd: () => { ends++ }, onFailed: (e) => { throw e },
    stage: { prepare: async () => {}, show: async () => {}, draw() {}, redraw() {}, setPilgrim() {}, thin() {}, setCover() {}, dispose() {} },
    screen: { shot: (cut) => { seen.push(cut.shot.id) }, time: (now) => { Object.assign(last, now) }, cover() {}, waiting() {}, dispose() {} },
  })
  const settle = () => new Promise<void>((done) => setImmediate(done))
  await settle()
  return {
    watch, timeline, seen, last, locks, pending, settle, ends: () => ends,
    hide(hidden: boolean) { doc.hidden = hidden; for (const f of listeners) f() },
  }
}

test('at every speed, each set of words stays up as long as the reading rule gives', async () => {
  for (const journey of ['umrah', 'hajj'] as const) for (const speed of [0.75, 1, 1.5]) {
    const w = await watching(journey)
    w.watch.speed(speed)
    const stayed = new Map<object, number>()
    for (let i = 0; i < 8000 && !w.watch.player.ended; i++) {
      const words = w.watch.player.cut.words
      w.watch.step(100)
      stayed.set(words, (stayed.get(words) ?? 0) + 0.1)
      await w.settle()
    }
    assert.deepEqual(w.seen, w.timeline.cuts.map((c) => c.shot.id), `${journey} at ${speed}: a shot was missed`)
    for (const [words, wall] of stayed) {
      const { say, dua } = words as { say: string; dua: string | null }
      assert.ok(wall * speed >= ruleSeconds(say, dua) - 0.2, `${journey} at ${speed}: "${say}" ${dua} only ${(wall * speed).toFixed(1)} s of film`)
    }
    assert.equal(w.ends(), 1)
    w.watch.dispose()
  }
})

test('with "wait at each dua", or words that scroll, the film stops once at every dua', async () => {
  for (const [journey, wait, scrolls] of [['umrah', true, false], ['hajj', true, false], ['umrah', false, true]] as const) {
    for (const speed of [0.75, 1, 1.5]) {
    const w = await watching(journey, wait)
    w.watch.speed(speed)
    w.watch.layout({ top: 0, bottom: 0, right: 0, scrolls })
    const held: string[] = []
    for (let i = 0; i < 8000 && !w.watch.player.ended; i++) {
      w.watch.step(100)
      await w.settle()
      if (w.last.held) { held.push(w.watch.player.cut.words.dua!); w.watch.toggle() }
    }
    assert.deepEqual(held, w.timeline.cuts.flatMap((c) => (c.shot.dua ? [c.shot.dua] : [])), `${journey} wait=${wait} scrolls=${scrolls} at ${speed}`)
    w.watch.dispose()
    }
  }
})

test('hiding the page pauses the film, and it stays paused', async () => {
  const w = await watching('umrah')
  w.watch.step(2000)
  w.hide(true)
  const at = w.watch.player.time
  w.hide(false)
  w.watch.step(2000)
  assert.equal(w.watch.player.playing, false)
  assert.equal(w.watch.player.time, at)
  w.watch.dispose()
})

test('the screen is kept awake while playing, and let go on pause and leave', async () => {
  const w = await watching('umrah')
  w.pending.splice(0).forEach((done) => done())
  await w.settle()
  w.watch.toggle()
  assert.ok(w.locks.every((l) => l.released), 'pause keeps the lock')
  w.watch.toggle()
  w.pending.splice(0).forEach((done) => done())
  await w.settle()
  w.watch.dispose()
  assert.ok(w.locks.length === 2 && w.locks.every((l) => l.released))
})

test('pausing and playing before the browser answers leaves no lock behind', async () => {
  const w = await watching('umrah')
  w.watch.toggle()
  w.watch.toggle()
  w.pending.splice(0).forEach((done) => done())
  await w.settle()
  w.watch.dispose()
  await w.settle()
  assert.equal(w.locks.filter((l) => !l.released).length, 0)
})

test('each count shows every number from 1 to its total', () => {
  for (const { shots } of Object.values(FILMS)) {
    const seen = new Map<string, Set<number>>()
    for (const s of shots) if (s.count) {
      const key = `${s.step} ${s.count.label} ${s.count.total}`
      const set = seen.get(key) ?? new Set<number>()
      for (const [, n] of s.count.done) set.add(n)
      seen.set(key, set)
    }
    for (const [key, set] of seen) {
      const total = Number(key.split(' ').at(-1))
      for (let n = 1; n <= total; n++) assert.ok(set.has(n), `${key}: ${n} is never shown`)
    }
  }
})

test("a rak'ah or pillar is not counted before it is done", () => {
  for (const id of ['u22', 'h37']) {
    const [first] = every.find((s) => s.id === id)!.count!.done
    assert.ok(!(first![0] === 0 && first![1] > 0), `${id} shows ${first![1]} from its first second`)
  }
})

test('within a step the acts come in the order of plans.ts', () => {
  for (const { shots } of Object.values(FILMS)) {
    const reached = new Map<string, number>()
    for (const s of shots) {
      if (s.step === 'H0') continue
      const i = PLANS[s.step]!.acts.findIndex((a) => a.id === s.act.split('/')[1])
      assert.ok(i >= (reached.get(s.step) ?? 0), s.id)
      reached.set(s.step, i)
    }
  }
})

test("film walks stay inside the place and clear of walls with the pilgrim's full width, at both paces", () => {
  for (const film of Object.values(FILMS)) for (const { shot: s, seconds } of timelineOf(film).cuts) {
    const map = PLACES[actOf(s).place]!
    for (const fastest of [Infinity, 3.4]) {
      const track = trackOf(s, map, fastest)
      for (let t = 0; t <= seconds; t += 0.05) {
        const { pos } = track.at(t)
        const { minX, maxX, minZ, maxZ } = map.bounds
        assert.ok(!overlaps(pos, 0.4, map.colliders) && pos.x >= minX && pos.x <= maxX && pos.z >= minZ && pos.z <= maxZ, `${s.id} at ${t.toFixed(2)} s`)
      }
    }
  }
})

test('a pilgrim who raises their hands, prays or sleeps in a film faces the qiblah', () => {
  for (const s of every) {
    if (!s.poses?.some(([, p]) => p === 'handsRaised' || p === 'pray' || p === 'sleep')) continue
    const act = actOf(s), map = PLACES[act.place]!
    const { pos, heading } = trackOf(s, map).at(999)
    const to = act.place === 'haram' ? { x: -pos.x, z: -pos.z } : act.place === 'masaa' ? { x: -1, z: 0 } : { x: 0, z: -1 }
    const dot = (Math.sin(heading) * to.x + Math.cos(heading) * to.z) / Math.hypot(to.x, to.z)
    assert.ok(dot > 0.95, `${s.id} faces away (${dot.toFixed(2)})`)
  }
})

test('no Arabic letters in any code of the films or the extras', () => {
  const files = ['game.ts', 'app.ts', 'extras/spots.ts', 'extras/view.ts', 'extras/practice.ts',
    ...['watch', 'watch-options', 'story', 'film-words', 'film-end', 'meeting', 'practice', 'book', 'extras-words'].map((n) => `ui/${n}.ts`),
    ...readdirSync(new URL('../src/film/', import.meta.url)).map((n) => `film/${n}`)]
  for (const file of files) assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /[\u0621-\u065f\u0671-\u06d3]/, file)
})

test('nothing that plays or ends a film can reach saved progress', () => {
  const files = [...readdirSync(new URL('../src/film/', import.meta.url)).map((n) => `film/${n}`),
    ...['watch', 'watch-options', 'story', 'film-words', 'film-end'].map((n) => `ui/${n}.ts`)]
  for (const file of files) assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /state\/(save|store)|localStorage/, file)
})

test('a film that shows a prayer shows all of its movements before the shot ends', () => {
  for (const film of Object.values(FILMS)) for (const { shot, seconds } of timelineOf(film).cuts) {
    if (!shot.poses?.some(([, p]) => p === 'prostrate')) continue
    for (const [at, pose] of shot.poses) assert.ok(at < seconds, `${shot.id} ends at ${seconds} s, before "${pose}" at ${at} s`)
  }
})
