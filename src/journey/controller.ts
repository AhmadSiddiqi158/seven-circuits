// Runs one step: feeds events to the rite, and turns what the rite says into duas, captions and goals.
// Knows nothing about Three.js. The 3D world and text mode both drive this same object.
import { actsFor } from './plans.ts'
import { CAPTIONS, HINTS, LEAVE_QUESTION, QUESTIONS, UNIT_LABELS, labelFor, type Question } from './text.ts'
import { REACH, buttonFor, extrasFor, isMeeting, listedAs, type Extra } from '../extras/spots.ts'
import { content } from '../content/index.ts'
import { currentSpot, inZone, riteFor, throwStatus } from '../rites/index.ts'
import type { Act, DuaRef, Hud, PilgrimId, PlaceId, PlaceMap, Pose, RiteEvent, RiteSignal, RiteState, Vec2, Zone } from '../types.ts'

/** What the controller needs from whatever is showing the step. */
export interface Stage {
  /** False in text mode, where the button does the next part from anywhere. */
  readonly walks: boolean
  loadMap(place: PlaceId): Promise<PlaceMap>
  /** Shows the act's place, clothes and hour. `moved` is false when the pilgrim can stay where they are. `at` is where to start, if not at the usual place. */
  enterAct(act: Act, map: PlaceMap, moved: boolean, at?: Zone): Promise<void>
  /** Plays a pose or a throw. Resolves when it is over; at once in text mode. */
  perform(pose: Pose, zone: Zone | undefined): Promise<void>
  throwAt(pillar: string): Promise<void>
  taken(zone: string): void
  /** The optional extras of this act. `open` is false while they must stay quiet: during worship, or beside a main act. */
  extras?(extras: readonly Extra[], open: boolean): void
  ask(question: Question): Promise<string>
}
export type ControllerOptions = {
  stepId: string; pilgrim: PilgrimId; leaveMinaOn: '12' | '13'; stage: Stage; hud: Hud
  resume?: { actId: string; units: number }
  /** Called whenever the place to resume from changes. */
  onProgress(actId: string, units: number): void
  /** A place or map could not be loaded. The step waits at `position`. */
  onError(error: unknown): void
  onLeaveChoice(day: '12' | '13'): void
  /** Optional things to open. `open` resolves when the card is closed. */
  extras?: { known(id: string): boolean; open(id: string): Promise<void> }
  onDone(): void
}
type Action = { label: string; zone: string; kind: 'visit' | 'takbir' | 'pick' | 'throw' | 'dua' | 'salute' | 'extra' }

export const isMan = (id: PilgrimId): boolean => id === 'tariq' || id === 'sami'
const WALK = 3.4
const FAST_FORWARD = 6.8

export function createController(o: ControllerOptions) {
  const { hud } = o
  let { leaveMinaOn } = o
  let acts = actsFor(o.stepId, leaveMinaOn)
  const resumed = acts.findIndex((a) => a.id === o.resume?.actId)
  let index = Math.max(0, resumed)
  let units = resumed < 0 ? 0 : o.resume!.units                     // done in this act, known even while it loads
  let entered: PlaceId | undefined
  let reported = resumed < 0 ? '' : `${acts[resumed]!.id}:${units}`
  let map: PlaceMap
  let state: RiteState
  let at: Vec2 = { x: 0, z: 0 }
  let ready = false
  let performing = false
  let disposed = false
  let openPopups = 0
  let salute = false
  let sinceRefresh = 0
  let shownAction: string | undefined
  let queue: Promise<void> = Promise.resolve()
  const seen = new Set<string>()
  const picked = new Set<string>()
  const listeners = new Set<(signal: RiteSignal, state: RiteState) => void>()
  const man = isMan(o.pilgrim)
  const act = (): Act => acts[index]!
  const key = (): string => `${o.stepId}/${act().id}`

  /** Pop-ups open one after another, and the world stands still until the last one closes. */
  const inTurn = (job: () => Promise<unknown>): Promise<void> => {
    openPopups++
    queue = queue.then(async () => { if (!disposed) await job() }).catch((error) => console.error(error)).then(() => {
      openPopups--
      if (openPopups === 0 && ready && !disposed) refresh()
      report()
    })
    return queue
  }
  const refKey = (ref: DuaRef): string => ('dua' in ref ? ref.dua : ref.none)

  function show(ref: DuaRef): void {
    if (seen.has(refKey(ref))) return void hud.showDua(ref, 'strip')
    seen.add(refKey(ref))
    void inTurn(() => hud.showDua(ref, 'full'))
  }

  function cue(id: string): void {
    for (const c of act().cues) if (c.at === id) show(c.show)
    const caption = CAPTIONS[key()]?.at?.[id]
    if (caption) void inTurn(async () => hud.say(caption))
    if (act().rite.kind === 'circuits' && id === 'unit') salute = !state.complete
  }

  function talbiyah(): void {
    const begun = (state.memory as { begun?: boolean }).begun
    const on = o.stepId === 'U2' || (o.stepId === 'U3' && !begun) || ['H2', 'H3'].includes(o.stepId)
      || (o.stepId === 'H1' && act().id === 'mina') || (o.stepId === 'H4' && state.done === 0)
    hud.setTalbiyah(on)
  }

  /** Extras stay quiet during tawaf, sa'i, prayer and duas, and wherever the step itself has something to do. */
  const extrasHere = (): readonly Extra[] => {
    if (!o.extras || !ready || state.complete) return []
    return extrasFor(o.stepId, act().id).filter((e) => !(e.early && state.done > 0))
  }
  const quiet = (): boolean => performing || blocked() || (state.memory as { begun?: boolean }).begun === true || (o.stage.walks && mainAction() !== null)
  const nearExtra = (): Extra | undefined => {
    if (!o.stage.walks || performing || (state.memory as { begun?: boolean }).begun) return undefined
    return extrasHere().find((e) => Math.hypot(e.x - at.x, e.z - at.z) < REACH)
  }
  const openExtra = (id: string): Promise<void> => inTurn(() => o.extras!.open(id))
  const greeted = new Set<string>()
  function refreshExtras(): void {
    if (!o.extras) return
    if (!ready) return
    const here = extrasHere(), open = !quiet() && !state.complete
    // People stay where they are to the end of the act, even when they have nothing more to say.
    o.stage.extras?.(extrasFor(o.stepId, act().id).filter((e) => isMeeting(e.id) || here.includes(e)), open)
    hud.setExtras(open && !o.stage.walks ? here.map(({ id }) => ({ id, label: listedAs(id) })) : [], (id) => void openExtra(id))
    const near = open ? nearExtra() : undefined
    if (!near || greeted.has(near.id)) return
    greeted.add(near.id)
    hud.announce(isMeeting(near.id) ? `${content.people[near.id]!.who} ${/ and /.test(content.people[near.id]!.who) ? 'are' : 'is'} here.` : 'There is something to look at here.')
  }

  function refresh(): void {
    refreshExtras()
    hud.setProgress(UNIT_LABELS[act().rite.kind], state.done, state.total)
    talbiyah()
    if (act().rite.kind === 'circuits' && map.circuit) {
      const { circuit, begun } = state.memory as { circuit: { progress: number }; begun: boolean }
      const full = Math.PI * 2
      hud.setDial({
        done: state.done, total: state.total, turn: begun ? Math.min(1, Math.max(0, circuit.progress / full)) : 0,
        marks: [{ label: 'Black Stone', turn: 0 }, { label: 'Yemeni Corner', turn: (map.circuit.marks.yemeni ?? 0) / full }],
      })
    } else hud.setDial(null)
    const goal = target()
    const metres = goal ? Math.hypot(goal.x - at.x, goal.z - at.z) : 0
    hud.setGoal(goalText(), goal && o.stage.walks && metres > goal.r ? metres : undefined)
    shownAction = o.stage.walks ? action()?.label : state.complete ? undefined : nextLabel()
    hud.setAction(ready && !performing && !blocked() ? shownAction ?? null : null)
  }

  function target(): Zone | null {
    if (!ready || state.complete) return null
    if (act().rite.kind === 'collect') {
      const left = Object.entries(map.zones).filter(([name]) => name.startsWith('pebble') && name !== 'pebbles' && !picked.has(name))
      left.sort((a, b) => Math.hypot(a[1].x - at.x, a[1].z - at.z) - Math.hypot(b[1].x - at.x, b[1].z - at.z))
      return left[0]?.[1] ?? null
    }
    return state.target ? map.zones[state.target] ?? null : null
  }

  function goalText(): string | null {
    if (state.complete) return null
    const kind = act().rite.kind
    if (kind === 'circuits' && (state.memory as { begun: boolean }).begun) return `Circuit ${state.done + 1}: the Kaaba stays on your left`
    if (kind === 'circuits' && inZone(map, 'start', at)) return 'Stand on the line and say the takbir'
    if (kind === 'collect') return 'Pick up a small pebble'
    const zone = target()
    if (!zone) return null
    if (state.target && inZone(map, state.target, at)) {
      if (kind === 'visit') return labelFor(currentSpot(state)!.action, man)
      if (kind === 'throws') return throwStatus(state).duaDue ? 'Face the qiblah and make your own dua' : `Throw at ${zone.label}`
    }
    return `Go to ${zone.label}`
  }

  /** What the action button does here, or null when there is nothing to do. */
  function action(): Action | null {
    if (state.complete) return null
    const main = mainAction()
    if (main) return main
    const extra = nearExtra()
    return extra ? { label: buttonFor(extra.id, o.extras!.known(extra.id)), zone: extra.id, kind: 'extra' } : null
  }
  function mainAction(): Action | null {
    const kind = act().rite.kind
    if (kind === 'visit') {
      const spot = currentSpot(state)
      return spot && inZone(map, spot.zone, at) ? { label: labelFor(spot.action, man), zone: spot.zone, kind: 'visit' } : null
    }
    if (kind === 'circuits') {
      const label = 'Point and say Allahu akbar'
      if (!(state.memory as { begun: boolean }).begun) return inZone(map, 'start', at) ? { label, zone: 'start', kind: 'takbir' } : null
      return salute ? { label, zone: 'start', kind: 'salute' } : null
    }
    if (kind === 'collect') {
      const near = Object.keys(map.zones).find((z) => /^(pebble|stone)\d/.test(z) && !picked.has(z) && inZone(map, z, at))
      return near ? { label: 'Pick it up', zone: near, kind: 'pick' } : null
    }
    if (kind === 'throws') {
      if (throwStatus(state).duaDue) {
        return inZone(map, state.target!, at) ? { label: 'Make my own dua', zone: state.target!, kind: 'dua' } : null
      }
      const pillar = Object.keys(map.pillars ?? {}).find((p) => inZone(map, p, at))
      return pillar ? { label: 'Throw a pebble', zone: pillar, kind: 'throw' } : null
    }
    return null
  }

  function send(event: RiteEvent): void {
    if (!ready || disposed) return
    if ('at' in event) at = event.at
    if (state.complete) return
    const result = riteFor(act().rite).update(state, event)
    state = result.state
    for (const signal of result.signals) {
      if (signal.type === 'hint') hud.hint(HINTS[signal.id] ?? '')
      if (signal.type === 'progress') note(signal.done)
      if (signal.type === 'cue') cue(signal.id)
      for (const listener of listeners) listener(signal, state)
      if (signal.type === 'complete') void queue.then(finishAct).catch(failed)
    }
    if (salute && act().rite.kind === 'circuits' && (state.memory as { circuit: { progress: number } }).circuit.progress > 0.6) salute = false
    // Position arrives sixty times a second. The distance on screen needs it about ten times; the button, at once.
    if (event.type === 'moved' && result.signals.length === 0 && action()?.label === shownAction && ++sinceRefresh < 6) return
    sinceRefresh = 0
    refresh()
  }

  async function act_(): Promise<void> {
    if (!ready || performing || blocked()) return
    const doing = action()
    if (!doing) return
    if (doing.kind === 'extra') return openExtra(doing.zone)
    performing = true
    refresh()
    const zone = map.zones[doing.zone]
    try {
      if (doing.kind === 'throw') {
        await o.stage.throwAt(doing.zone)
        send({ type: 'hit', pillar: doing.zone })
      } else {
        const spot = doing.kind === 'visit' ? currentSpot(state) : null
        const pose: Pose = spot?.pose ?? ({ takbir: 'point', salute: 'point', pick: 'pickUp', dua: 'handsRaised' } as Record<string, Pose>)[doing.kind] ?? 'stand'
        if (doing.kind === 'salute') salute = false
        await o.stage.perform(pose, zone)
        if (doing.kind === 'pick' && doing.zone.startsWith('pebble')) { picked.add(doing.zone); o.stage.taken(doing.zone) }
        if (doing.kind !== 'salute') send({ type: 'acted', zone: doing.zone })
      }
    } finally { performing = false }
    if (!disposed) refresh()
  }

  const blocked = (): boolean => openPopups > 0
  const note = (done: number): void => { units = done; void Promise.resolve().then(report) }
  /** Reports a place only once its duas are closed, so that someone who stops before reading one meets it again. */
  const report = (): void => {
    const spot = `${act().id}:${units}`
    if (disposed || openPopups > 0 || spot === reported) return
    reported = spot
    o.onProgress(act().id, units)
  }
  const failed = (error: unknown): void => { if (!disposed) o.onError(error) }

  /** Someone who comes back part way starts where the last unit ended: on the hill, or at the line. */
  function resumePoint(now: Act): Zone | undefined {
    if (units === 0) return undefined
    if (now.rite.kind === 'legs') return map.zones[units % 2 === 0 ? now.rite.from : now.rite.to]
    return now.rite.kind === 'circuits' ? map.zones.start : undefined
  }

  async function startAct(): Promise<void> {
    ready = false
    salute = false
    picked.clear()
    const now = act()
    map = await o.stage.loadMap(now.place)
    if (disposed) return
    state = riteFor(now.rite).start(now.rite, map, units)
    if (units > state.total) { units = 0; return startAct() }        // a damaged save
    if (units === state.total) return finishAct()                   // stopped after the last unit, before moving on
    const moved = entered !== now.place
    const from = resumePoint(now)
    if (moved) at = from ?? map.spawns?.[o.stepId] ?? map.spawn
    await o.stage.enterAct(now, map, moved, from)
    if (disposed) return
    entered = now.place
    ready = true
    hud.hideStrip()
    const question = QUESTIONS[key()]
    if (question && units === 0 && !(question.menOnly && !man)) void inTurn(() => askUntilRight(question))
    if (units === 0 && now.rite.kind !== 'circuits' && now.rite.kind !== 'legs') cue('start')
    const lines = CAPTIONS[key()]
    const said = [lines?.start, man ? lines?.men : lines?.women].filter(Boolean).join(' ')
    if (said) void inTurn(async () => hud.say(said))
    refresh()
    void queue.then(() => { if (!disposed && ready) refresh() })
  }

  async function askUntilRight(q: Question): Promise<void> {
    let now = q
    while (!disposed) {
      const answer = await o.stage.ask(now)
      if (q.right === null || answer === q.right) return
      now = { ...q, text: q.wrong ?? '' }
    }
  }

  async function finishAct(): Promise<void> {
    if (disposed) return
    ready = false
    if (o.stepId === 'H8' && act().id === 'day12') {
      leaveMinaOn = (await o.stage.ask(LEAVE_QUESTION)) === '13' ? '13' : '12'
      if (disposed) return
      o.onLeaveChoice(leaveMinaOn)
      acts = actsFor(o.stepId, leaveMinaOn)
    }
    if (index + 1 >= acts.length) return o.onDone()
    index++
    note(0)
    await startAct()
  }

  /** One unit without walking or timing. */
  async function doNext(): Promise<void> {
    if (!ready || performing || blocked() || state.complete) return
    const kind = act().rite.kind
    if (kind === 'collect') {
      const next = Object.keys(map.zones).find((z) => /^pebble\d/.test(z) && !picked.has(z))
      if (next) { picked.add(next); o.stage.taken(next) }
    }
    hud.hideStrip()
    send({ type: 'auto' })
  }

  /** The label for "do the next part" in text mode. */
  function nextLabel(): string {
    const rite = act().rite
    if (rite.kind === 'visit') return labelFor(currentSpot(state)?.action ?? 'Go on', man)
    if (rite.kind === 'circuits') return `Walk circuit ${state.done + 1}`
    if (rite.kind === 'legs') return `Walk to ${map.zones[state.done % 2 === 0 ? rite.to : rite.from]?.label ?? 'the other hill'}`
    if (rite.kind === 'collect') return 'Pick up a small pebble'
    const now = throwStatus(state)
    return now.duaDue ? 'Step aside and make my own dua' : `Throw pebble ${now.thrown + 1} at ${map.zones[now.pillar ?? '']?.label ?? 'the pillar'}`
  }

  /** Metres per second right now, following the men's and women's guidance. */
  function speed(): number {
    const rite = act().rite.kind
    const repeat = (o.stepId === 'H7' || o.stepId === 'H9') && state.done >= 1 && state.done < state.total - 1
    if (repeat && (rite === 'circuits' || rite === 'legs')) return FAST_FORWARD
    if (man && o.stepId === 'U3' && rite === 'circuits' && state.done < 3 && (state.memory as { begun: boolean }).begun) return 4.2
    if (man && rite === 'legs' && inZone(map, 'green', at)) return 4.6
    return WALK
  }

  return {
    get current() { return act() },
    get state() { return state },
    get ready() { return ready },
    get map() { return map },
    get blocked() { return blocked() || performing },
    get frozen() { return blocked() },
    start: () => startAct().catch(failed),
    send, act: act_, doNext, nextLabel, speed, target, refresh, inTurn,
    subscribe(listener: (signal: RiteSignal, state: RiteState) => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
    dispose() { disposed = true; ready = false; listeners.clear() },
  }
}
export type Controller = ReturnType<typeof createController>
