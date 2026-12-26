// Turns player events into progress for each kind of rite. Pure: no 3D, no browser, no religious text.
import type { PlaceMap, Rite, RiteEvent, RiteSignal, RiteSpec, RiteState, Vec2 } from '../types.ts'
import { advanceCircuits, angleAt, startCircuits, type CircuitState } from './circuits.ts'

type Spec<K extends RiteSpec['kind']> = Extract<RiteSpec, { kind: K }>
type Result = { state: RiteState; signals: RiteSignal[] }

const DEG = Math.PI / 180
const BEGIN_WINDOW = 20 * DEG
const WRONG_WAY = 45 * DEG

export const inZone = (map: PlaceMap, zone: string, at: Vec2): boolean => {
  const z = map.zones[zone]
  return !!z && Math.hypot(at.x - z.x, at.z - z.z) <= z.r
}

const same = (state: RiteState, ...signals: RiteSignal[]): Result => ({ state, signals })
const hint = (id: string): RiteSignal => ({ type: 'hint', id })
const cue = (id: string): RiteSignal => ({ type: 'cue', id })

/** One more unit done: progress, a cue for it, and completion when it was the last. */
function countUp(state: RiteState, next: Partial<RiteState>, cues: string[] = []): Result {
  const done = state.done + 1
  const complete = done >= state.total
  const signals: RiteSignal[] = [{ type: 'progress', done, total: state.total }, cue('unit'), cue(`unit:${done}`), ...cues.map(cue)]
  if (complete) signals.push(cue('complete'), { type: 'complete' })
  const merged = { ...state, ...next, done, complete }
  return { state: complete ? { ...merged, target: undefined } : merged, signals }
}

// --- Tawaf -----------------------------------------------------------------------------------

interface CircuitMemory { map: PlaceMap; begun: boolean; circuit: CircuitState; passed: string[]; warned: boolean }

const circuits: Rite = {
  start(spec, map, done = 0) {
    const { startAngle } = map.circuit!
    const memory: CircuitMemory = {
      map, begun: done > 0, circuit: { ...startCircuits(startAngle, startAngle), count: done }, passed: [], warned: false,
    }
    return { done, total: (spec as Spec<'circuits'>).total, complete: false, target: 'start', memory }
  },
  update(state, event) {
    const m = state.memory as CircuitMemory
    const { centre, startAngle, marks } = m.map.circuit!
    const angle = 'at' in event ? angleAt(event.at.x - centre.x, event.at.z - centre.z) : m.circuit.angle

    if (event.type === 'auto') {
      const circuit = { ...startCircuits(startAngle, startAngle), count: state.done + 1 }
      const ahead = Object.keys(marks).filter((name) => !m.passed.includes(name)).map((name) => cue(`mark:${name}`))
      const up = countUp(state, { memory: { ...m, begun: true, circuit, passed: [], warned: false } })
      return { state: up.state, signals: [...(m.begun ? [] : [cue('start')]), ...ahead, ...up.signals] }
    }
    if (event.type === 'teleported') return same({ ...state, memory: { ...m, circuit: { ...m.circuit, angle } } })
    if (event.type === 'acted') {
      if (m.begun) return same(state)
      const offset = startCircuits(m.circuit.angle, startAngle).progress
      if (Math.abs(offset) > BEGIN_WINDOW) return same(state, hint('startAtLine'))
      if (offset > 4 * DEG) return same(state, hint('stepBackToLine'))
      const circuit = startCircuits(m.circuit.angle, startAngle)
      return same({ ...state, target: undefined, memory: { ...m, begun: true, circuit } }, cue('start'))
    }
    if (event.type !== 'moved') return same(state)
    if (!m.begun) return same({ ...state, memory: { ...m, circuit: { ...m.circuit, angle } } })

    const circuit = advanceCircuits(m.circuit, angle, state.total)
    if (circuit.count > m.circuit.count) return countUp(state, { memory: { ...m, circuit, passed: [], warned: false } })

    const signals: RiteSignal[] = []
    let { passed, warned } = m
    for (const [name, at] of Object.entries(marks)) {
      if (!passed.includes(name) && circuit.progress >= at) {
        passed = [...passed, name]
        signals.push(cue(`mark:${name}`))
      }
    }
    if (circuit.backwards > WRONG_WAY && !warned) { warned = true; signals.push(hint('wrongWay')) }
    if (circuit.backwards === 0) warned = false
    return { state: { ...state, memory: { ...m, circuit, passed, warned } }, signals }
  },
}

// --- Sa'i ------------------------------------------------------------------------------------

interface LegMemory { map: PlaceMap; spec: Spec<'legs'>; begun: boolean; inWrong: boolean; inMark: string | null }

const legs: Rite = {
  start(spec, map, done = 0) {
    const s = spec as Spec<'legs'>
    const memory: LegMemory = { map, spec: s, begun: done > 0, inWrong: false, inMark: null }
    return { done, total: s.total, complete: false, target: done > 0 ? legTarget(s, done) : s.from, memory }
  },
  update(state, event) {
    const m = state.memory as LegMemory
    const arrive = (): Result => {
      if (!m.begun) {
        return same({ ...state, target: m.spec.to, memory: { ...m, begun: true } }, cue('start'))
      }
      const up = countUp(state, { memory: { ...m, inWrong: false } })
      return up.state.complete ? up : { ...up, state: { ...up.state, target: legTarget(m.spec, up.state.done) } }
    }
    if (event.type === 'auto') {
      const first = arrive()
      if (m.begun) return { ...first, signals: [cue('mark:green'), ...first.signals] }
      const second = legs.update(first.state, event)
      return { state: second.state, signals: [...first.signals, ...second.signals] }
    }
    if (event.type !== 'moved') return same(state)
    if (inZone(m.map, state.target!, event.at)) return arrive()
    // Reaching Marwah before sa'i has begun at Safa.
    const inWrong = !m.begun && inZone(m.map, m.spec.to, event.at)
    const inMark = m.begun && inZone(m.map, 'green', event.at) ? 'green' : null
    const signals: RiteSignal[] = []
    if (inWrong && !m.inWrong) signals.push(hint('beginAtSafa'))
    if (inMark && !m.inMark) signals.push(cue('mark:green'))
    return { state: { ...state, memory: { ...m, inWrong, inMark } }, signals }
  },
}
const legTarget = (s: Spec<'legs'>, done: number): string => (done % 2 === 0 ? s.to : s.from)

// --- Collecting pebbles ----------------------------------------------------------------------

const collect: Rite = {
  start: (spec, _map, done = 0) => ({ done, total: (spec as Spec<'collect'>).total, complete: false, target: 'pebbles', memory: [] }),
  update(state, event) {
    const taken = state.memory as string[]
    if (event.type === 'auto') return countUp(state, {})
    if (event.type !== 'acted') return same(state)
    if (event.zone.startsWith('stone')) return same(state, hint('tooBig'))
    if (!event.zone.startsWith('pebble') || taken.includes(event.zone)) return same(state)
    return countUp(state, { memory: [...taken, event.zone] })
  },
}

// --- Stoning ---------------------------------------------------------------------------------

interface ThrowMemory { order: Spec<'throws'>['order']; index: number; thrown: number; duaDue: boolean }

export const duaSpot = (pillar: string): string => `${pillar}Dua`

const throws: Rite = {
  start(spec, _map, done = 0) {
    const { order } = spec as Spec<'throws'>
    let index = 0
    let thrown = done
    while (order[index] && thrown >= order[index]!.count) thrown -= order[index++]!.count
    const total = order.reduce((sum, p) => sum + p.count, 0)
    const before = thrown === 0 ? order[index - 1] : undefined
    const duaDue = !!order[index] && !!before?.duaAfter               // the own dua between two pillars is still to come
    const memory: ThrowMemory = { order, index, thrown, duaDue }
    return { done, total, complete: false, target: duaDue ? duaSpot(before!.pillar) : order[index]?.pillar, memory }
  },
  update(state, event) {
    const m = state.memory as ThrowMemory
    const now = m.order[m.index]
    if (!now) return same(state)

    if (m.duaDue) {
      const previous = m.order[m.index - 1]!.pillar
      if (event.type === 'auto' || (event.type === 'acted' && event.zone === duaSpot(previous))) {
        return same({ ...state, target: now.pillar, memory: { ...m, duaDue: false } }, cue('dua'))
      }
      return event.type === 'hit' ? same(state, hint('duaFirst')) : same(state)
    }
    if (event.type === 'hit' && event.pillar === 'missed') return same(state, hint('missed'))
    if (event.type === 'hit' && event.pillar !== now.pillar) {
      return same(state, hint(m.order.length === 1 ? 'onlyAqabah' : 'pillarOrder'))
    }
    if (event.type !== 'hit' && event.type !== 'auto') return same(state)

    const thrown = m.thrown + 1
    if (thrown < now.count) return countUp(state, { memory: { ...m, thrown } })
    const memory = { ...m, index: m.index + 1, thrown: 0, duaDue: now.duaAfter }
    return countUp(state, { memory, target: now.duaAfter ? duaSpot(now.pillar) : m.order[m.index + 1]?.pillar })
  },
}

/** What the player sees at the jamarat: which pillar, how many there, and whether a dua is due. */
export function throwStatus(state: RiteState): { pillar: string | null; thrown: number; of: number; duaDue: boolean } {
  const m = state.memory as ThrowMemory
  const now = m.order[m.index]
  return { pillar: now?.pillar ?? null, thrown: m.thrown, of: now?.count ?? 0, duaDue: m.duaDue }
}

// --- Visits: go to a spot and do something there ---------------------------------------------

interface VisitMemory { spec: Spec<'visit'>; index: number; times: number }

const visit: Rite = {
  start(spec, _map, done = 0) {
    const s = spec as Spec<'visit'>
    let index = 0
    let times = done
    while (s.spots[index] && times >= s.spots[index]!.times) times -= s.spots[index++]!.times
    const total = s.spots.reduce((sum, spot) => sum + spot.times, 0)
    return { done, total, complete: false, target: s.spots[index]?.zone, memory: { spec: s, index, times } satisfies VisitMemory }
  },
  update(state, event) {
    const m = state.memory as VisitMemory
    const spot = m.spec.spots[m.index]
    if (!spot || (event.type !== 'auto' && event.type !== 'acted')) return same(state)
    if (event.type === 'acted' && event.zone !== spot.zone) return same(state, hint('notHere'))
    const last = m.times + 1 >= spot.times
    const memory: VisitMemory = last ? { ...m, index: m.index + 1, times: 0 } : { ...m, times: m.times + 1 }
    const target = last ? m.spec.spots[m.index + 1]?.zone : spot.zone
    return countUp(state, { memory, target }, [`spot:${m.index}`])
  },
}

/** The spot now due in a visit, for the action button. */
export function currentSpot(state: RiteState): Spec<'visit'>['spots'][number] | null {
  const m = state.memory as VisitMemory
  return m.spec?.spots[m.index] ?? null
}

const RITES: Record<RiteSpec['kind'], Rite> = { circuits, legs, collect, throws, visit }
export const riteFor = (spec: RiteSpec): Rite => RITES[spec.kind]
export type { RiteEvent }
