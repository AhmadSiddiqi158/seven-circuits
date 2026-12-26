// The 3D side of a step: walks the pilgrim, tells the controller where they are, and shows where to go.
import { Vector3 } from 'three'
import { createCamera } from './engine/camera.ts'
import { createInput } from './engine/input/index.ts'
import { createLoop } from './engine/loop.ts'
import { createGoal, createGroundPath, type Goal, type GroundPath } from './engine/markers.ts'
import { headingOf, lerp, lerpAngle } from './engine/maths.ts'
import { createMover } from './engine/movement.ts'
import { createRenderer, webglAvailable } from './engine/renderer.ts'
import { ringForward, ringPoint, ringScale } from './engine/ring.ts'
import { createPilgrim, type Pilgrim } from './characters/pilgrim.ts'
import { THROW_RELEASE } from './characters/poses.ts'
import { type Controller, type Stage } from './journey/controller.ts'
import { findRoute } from './journey/route.ts'
import { loadMap } from './journey/text-stage.ts'
import { buildSet, loadPlace, type SceneOptions, type SceneSet } from './scene.ts'
import { EXTRAS, isMeeting } from './extras/spots.ts'
import { createExtras, type ExtrasView } from './extras/view.ts'
import type { Shot } from './film/film.ts'
import { createFilmStage, type FilmStage } from './film/stage.ts'
import { basinSpot, createPebbles } from './thrown.ts'
import type { Act, Hud, InputFrame, PilgrimId, Place, PlaceMap, Pose, SaveV1, Vec2, Zone } from './types.ts'

const POSE_SECONDS: Partial<Record<Pose, number>> = { sleep: 3, sit: 2, handsRaised: 2.6, drink: 2, point: 1.1, pickUp: 0.9, stand: 0.8 }
const STILL: Pose = 'stand'
/** The movements of one rak'ah, with seconds for each. */
const RAKAH: [Pose, number][] = [['pray', 1.8], ['bow', 1.3], ['stand', 0.7], ['prostrate', 1.6], ['sit', 1], ['prostrate', 1.6]]
const REROUTE = 0.4                                                 // seconds between new routes to the goal

type Options = { settings(): SaveV1['settings']; onLost(): void }

export function createGame(host: HTMLElement, options: Options) {
  if (!webglAvailable()) throw new Error('WebGL 2 is not available')
  const systemCalm = matchMedia('(prefers-reduced-motion: reduce)')
  const calm = (): boolean => { const { motion } = options.settings(); return motion === 'reduced' || (motion === 'system' && systemCalm.matches) }
  const low = (): boolean => options.settings().quality === 'low'

  let people: SceneSet['people'] | null = null
  let film: FilmStage | null = null
  let halvings = 0
  let turn = 0                                                      // goes up when a step ends, so late loads know they are late
  let touched = false                                               // pebbles were taken from this place
  const sceneOptions = (): SceneOptions => ({ low: low(), calm: calm(), halvings })
  const view = createRenderer(host, {
    quality: options.settings().quality,
    onReduceCrowd: () => { halvings++; people?.thin(); film?.thin() },
    onContextLost: () => options.onLost(),
  })
  const camera = createCamera(view.camera, { reducedMotion: calm() })
  const mover = createMover({ x: 0, z: 0 })
  const pebbles = createPebbles(view.scene)
  const input = createInput({
    surface: view.canvas, host, pickGround: view.pickGround,
    onRecentre: () => { trail = []; mover.walkTo(null); camera.recentre() }, onZoom: (steps) => camera.zoom(steps),
    stickSide: () => options.settings().stick,
  })

  let controller: Controller | null = null
  let hud: Hud | null = null
  let place: Place | null = null
  let time: Act['time'] | null = null
  let who: { id: PilgrimId; body: Pilgrim } | null = null
  let extras: ExtrasView | null = null
  let land: PlaceMap | null = null                                 // the map, with the people to meet as solid spots
  let standing = ''                                                 // who those people are
  let markers: { goal: Goal; path: GroundPath; me: Goal } | null = null
  let trail: Vec2[] = []                                            // points still to walk through
  let group = false                                                 // "Walk with the group"
  let paused = false
  let manual = false                                                // tests move time by hand
  let forced: Partial<InputFrame> | null = null
  let waits: { left: number; done(): void }[] = []                  // measured in game time
  let routeAge = REROUTE
  let ringShown = false
  let frameNow: PlaceMap['bounds'] | null = null                    // what the still view shows
  const point = new Vector3()

  const wait = (seconds: number): Promise<void> => new Promise((done) => { waits.push({ left: seconds, done }) })
  const walker = () => ({ pos: mover.pos, heading: mover.heading, speed: mover.speed, auto: group || trail.length > 0 || mover.target !== null })
  const circling = (): boolean => !!controller?.ready && controller.current.rite.kind === 'circuits'
    && !controller.state.complete && (controller.state.memory as { begun: boolean }).begun

  function stopWalking(): void {
    trail = []
    mover.walkTo(null)
    if (group) { group = false; hud?.setGroup(false) }
  }
  function walkAlong(points: Vec2[]): void {
    trail = points.slice(1)
    mover.walkTo(trail.shift() ?? null)
  }

  /**
   * Reduced motion: the camera never follows. It shows a fixed stretch of ground, and cuts to the next stretch when
   * the pilgrim nears the edge. The whole tawaf ring fits in one view.
   */
  function frameStill(fresh = false): void {
    if (!calm() || !place) { if (frameNow) { frameNow = null; camera.setStill(null) } return }
    const { x, z } = mover.pos
    const ring = place.map.circuit?.ring
    if (ring && ringScale(mover.pos, ring) < 1.35) {
      const next = { minX: ring.x - ring.rx - 3, maxX: ring.x + ring.rx + 3, minZ: ring.z - ring.rz - 3, maxZ: ring.z + ring.rz + 5 }
      if (fresh || frameNow?.minX !== next.minX || frameNow.minZ !== next.minZ) camera.setStill(frameNow = next)
      return
    }
    const edge = 3
    if (!fresh && frameNow && x > frameNow.minX + edge && x < frameNow.maxX - edge && z > frameNow.minZ + edge && z < frameNow.maxZ - edge) return
    const halfX = view.camera.aspect < 1 ? 9 : 14, halfZ = view.camera.aspect < 1 ? 13 : 10
    camera.setStill(frameNow = { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ })
  }

  // --- Showing an act ---

  /** `late` says whether the step ended while its place was loading. */
  async function showPlace(map: PlaceMap, act: Act, anew: boolean, late: () => boolean): Promise<void> {
    if (place?.map === map && time === act.time && !(anew && touched)) return
    const module = await loadPlace(map.id)
    if (late()) return
    clearPlace()
    time = act.time
    const clear = EXTRAS.filter((e) => e.place === map.id).map(({ x, z }) => ({ x, z, r: 1.5 }))
    const set = buildSet(module, act, { ...sceneOptions(), clear })
    ;({ place, people } = set)
    const { ground } = set
    const colors = time === 'night' ? 'night' : 'day'
    markers = {
      goal: createGoal({ colors, reducedMotion: calm(), ...ground }), path: createGroundPath({ colors, reducedMotion: calm(), ...ground }),
      me: createGoal({ colors: 'night', reducedMotion: true, ...ground }),
    }
    extras = createExtras({ quality: low() ? 'low' : 'high', calm: calm(), colors, ...ground })
    land = map
    standing = ''
    view.scene.add(extras.root, place.root, people.root, markers.goal.root, markers.path.root, markers.me.root)
    view.setTime(time)
    camera.setColliders(place.tall ?? map.colliders)
  }
  function clearPlace(): void {
    for (const thing of [place, people, extras, markers?.goal, markers?.path, markers?.me]) {
      if (!thing) continue
      view.scene.remove(thing.root)
      thing.dispose()
    }
    place = people = extras = markers = land = null
    touched = false
  }
  function dress(id: PilgrimId, act: Act): void {
    if (who?.id !== id) {
      if (who) { view.scene.remove(who.body.root); who.body.dispose() }
      who = { id, body: createPilgrim({ id, outfit: act.outfit, quality: low() ? 'low' : 'high' }) }
      view.scene.add(who.body.root)
    }
    who.body.setOutfit(act.outfit)
    who.body.setPose(STILL)
  }

  function stage(set: { pilgrim: PilgrimId; stepId: string; ask: Stage['ask']; known(id: string): boolean }): Stage {
    const mine = turn
    const late = (): boolean => mine !== turn
    let anew = true
    return {
      loadMap, walks: true, ask: (q) => { stopWalking(); return set.ask(q) },
      async enterAct(act, map, moved, from) {
        host.classList.add('is-changing')
        try {
          stopWalking()
          await showPlace(map, act, anew, late)
          if (late()) return
          anew = false
          dress(set.pilgrim, act)
          people?.setAct(act)
          if (moved) {
            const at = map.spawns?.[set.stepId] ?? map.spawn
            if (from) mover.teleport(from, headingOf(map.spawn.x - from.x, map.spawn.z - from.z))
            else mover.teleport(at, at.heading)
          }
          ringShown = false
          routeAge = REROUTE
          camera.setTravel(null)
          camera.setReducedMotion(calm())
          frameStill(true)
          camera.snap(walker())
        } finally { if (!late()) host.classList.remove('is-changing') }
      },
      async perform(pose, zone) {
        const walking = pose === 'point' && circling()
        if (!walking) stopWalking()
        if (zone?.face && !walking) turnTo(zone.face)
        for (const [part, seconds] of pose === 'pray' ? RAKAH : [[pose, POSE_SECONDS[pose] ?? 1] as const]) {
          if (late()) return
          who?.body.setPose(part)
          await wait(seconds)
        }
        if (late()) return
        who?.body.setPose(STILL)
      },
      async throwAt(pillar) {
        const to = place?.map.pillars?.[pillar]
        if (!to) return
        stopWalking()
        turnTo(basinSpot(to, mover.pos))
        who?.body.setPose('throw')
        await wait(THROW_RELEASE)
        if (late()) return
        await pebbles.throw({ ...mover.pos }, to)
        if (late()) return
        who?.body.setPose(STILL)
      },
      extras(list, open) {
        if (late() || !extras || !place) return
        extras.show(list, open, controller?.current.outfit ?? 'ihram', set.known)
        const people = list.filter((e) => isMeeting(e.id))
        const ids = people.map((e) => e.id).join()
        if (ids !== standing) {
          standing = ids
          land = { ...place.map, colliders: [...place.map.colliders, ...people.map(({ x, z }) => ({ shape: 'circle' as const, x, z, r: 0.45 }))] }
        }
      },
      taken: (zone) => { touched = true; place?.setTaken?.(zone) },
    }
  }
  /** Turns the pilgrim, and brings the camera round behind them so the player sees what they face. */
  function turnTo(at: Vec2): void {
    mover.teleport(mover.pos, headingOf(at.x - mover.pos.x, at.z - mover.pos.z))
    camera.recentre()
  }

  // --- Every step of time ---

  function update(dt: number): void {
    const c = controller
    const frame: InputFrame = { ...input.read(), ...forced }
    if (!c?.ready || !place || !who) return
    const frozen = paused || c.frozen || !!document.querySelector('dialog[open]')
    if (frozen) {
      if (trail.length || mover.target) { trail = []; mover.walkTo(null) }
      who.body.setSpeed(0)
      who.body.update(dt)
      return
    }
    for (const w of waits) w.left -= dt
    const over = waits.filter((w) => w.left <= 0)
    waits = waits.filter((w) => w.left > 0)
    for (const w of over) w.done()
    pebbles.update(dt)

    if (frame.act) void c.act()
    camera.turn(frame.look)
    const steering = Math.hypot(frame.move.x, frame.move.y) > 0.08
    if (steering && (group || trail.length)) stopWalking()

    const ring = circling() ? place.map.circuit?.ring : undefined
    const still = calm()
    let move = frame.move
    let walkTo = frame.walkTo
    if (ring && group && !c.blocked) move = { x: 0, y: 1 }
    // Pointing at the Black Stone is done while walking on; every other act is done standing.
    const standing = c.blocked && !ring
    if (standing) { move = { x: 0, y: 0 }; walkTo = undefined }
    if (walkTo && !ring) { group = false; hud?.setGroup(false); walkAlong(findRoute(land!, mover.pos, walkTo)); walkTo = undefined }

    mover.setSpeed(c.speed())
    const forward = ring && (!still || group) ? ringForward(mover.pos, ring, c.speed()) : camera.moveYaw
    const ended = mover.update(dt, { move, ...(walkTo ? { walkTo } : {}) }, forward, { ...land!, ...(ring ? { ring } : {}) })
    if (ended === 'arrived' && trail.length) mover.walkTo(trail.shift()!)
    else if (ended === 'blocked') trail = []
    else if (ended === 'behind') hud?.hint('Turn around. The Kaaba stays on your left.')
    c.send({ type: 'moved', at: mover.pos })
    if (!c.ready || !place) return

    if (group && !ring && !trail.length && !mover.target && !standing) followGroup(c)
    frameStill()
    camera.setTravel(ring && !still ? ringForward(mover.pos, ring, c.speed()) : null)
    who.body.setSpeed(mover.speed)
    who.body.update(dt)
    extras?.update(dt, mover.pos)
    people?.update(dt, mover.pos, mover.heading, c.target())
    place.update(dt, mover.pos)
    guide(dt, c, !!ring)
  }

  function followGroup(c: Controller): void {
    const goal = c.target()
    // A pillar is solid, so the group stops in front of it.
    const near = goal && (c.current.rite.kind === 'throws' ? goal.r - 0.3 : Math.min(1, goal.r))
    if (!goal || Math.hypot(goal.x - mover.pos.x, goal.z - mover.pos.z) < near!) return stopWalking()
    walkAlong(findRoute(land!, mover.pos, goal))
  }

  /** Arrows on the ground, the goal ring, and the arrow at the edge of the screen. */
  function guide(dt: number, c: Controller, inRing: boolean): void {
    if (!markers || !place) return
    const { goal, path, me } = markers
    const to = c.target()
    routeAge += dt
    if (inRing) {
      if (!ringShown) {
        const { ring } = place.map.circuit!
        path.set(Array.from({ length: 72 }, (_, i) => ringPoint((i / 72) * Math.PI * 2, ring)), true)
        goal.hide()
        ringShown = true
      }
    } else if (routeAge >= REROUTE) {
      routeAge = 0
      ringShown = false
      const near = !to || Math.hypot(to.x - mover.pos.x, to.z - mover.pos.z) < to.r
      path.set(near ? [] : findRoute(land!, mover.pos, to))
      if (to) goal.show(to, { radius: to.r, pin: place.map.id !== 'haram' })
      else goal.hide()
    }
    goal.update(dt)
    path.update(dt, mover.pos)
    if (calm()) me.show(mover.pos, { radius: 1.3, pin: true })
    else me.hide()
    hud?.setGoalArrow(to && !inRing ? offScreen(to) : null)
  }
  function offScreen(at: Zone): number | null {
    point.set(at.x, 0.5, at.z).project(view.camera)
    const behind = point.z > 1
    if (!behind && Math.abs(point.x) < 0.92 && Math.abs(point.y) < 0.92) return null
    return Math.round(Math.atan2(behind ? -point.x : point.x, behind ? -Math.abs(point.y) : point.y) * 12) / 12
  }

  function render(alpha: number, dt: number): void {
    if (!who) return
    const at = { x: lerp(mover.previous.x, mover.pos.x, alpha), z: lerp(mover.previous.z, mover.pos.z, alpha) }
    const heading = lerpAngle(mover.previousHeading, mover.heading, alpha)
    const height = place?.heightAt?.(at) ?? 0
    who.body.root.position.set(at.x, height, at.z)
    who.body.root.rotation.y = heading
    camera.update(dt, { ...walker(), pos: at, heading })
    view.render(at, dt, height)
  }

  const loop = createLoop({ update, render })
  loop.start()
  loop.pause()

  return {
    stage,
    enter(next: Controller, nextHud: Hud, name: string) {
      view.canvas.setAttribute('role', 'application')
      view.canvas.setAttribute('aria-label', `${name}, 3D view. Use the arrow keys to walk, or choose Do this step for me.`)
      controller = next
      hud = nextHud
      paused = false
      host.hidden = false
      input.setEnabled(true)
      view.canvas.focus({ preventScroll: true })
      if (!manual) loop.resume()
    },
    leave() {
      turn++
      host.classList.remove('is-changing')
      stopWalking()
      for (const w of waits) w.done()
      waits = []
      pebbles.clear()
      controller = null
      hud = null
      host.hidden = true
      input.setEnabled(false)
      loop.pause()
    },
    /** Gives the canvas to a film. The place of the last step is cleared; the next step builds its own. */
    film(pilgrim: PilgrimId, name: string, shots: readonly Shot[]): FilmStage {
      this.leave()
      clearPlace()
      if (who) { view.scene.remove(who.body.root); who.body.dispose(); who = null }
      view.canvas.setAttribute('role', 'img')
      view.canvas.setAttribute('aria-label', name)
      host.hidden = false
      host.classList.add('is-film')                                 // hides the touch stick
      const stage = film = createFilmStage(view, { scene: sceneOptions, pilgrim, shots })
      return Object.assign(stage, { dispose: ((end) => () => { end(); if (film === stage) film = null; host.hidden = true; host.classList.remove('is-film') })(stage.dispose) })
    },
    calm,
    focus: () => view.canvas.focus({ preventScroll: true }),
    pause(on: boolean) { paused = on; input.setEnabled(!on) },
    toggleGroup(): boolean {
      if (group) stopWalking()
      else { stopWalking(); group = true }
      return group
    },
    settingsChanged() {
      camera.setReducedMotion(calm())
      frameStill(true)
      camera.snap(walker())
    },
    position: () => ({ x: mover.pos.x, z: mover.pos.z, heading: mover.heading, speed: mover.speed }),
    teleport(at: Vec2) { stopWalking(); mover.teleport(at); controller?.send({ type: 'teleported', at }); camera.snap(walker()) },
    manual(on: boolean) { manual = on; if (on) loop.pause(); else loop.resume() },
    step: (ms: number) => loop.step(ms),
    override(frame: Partial<InputFrame> | null) { forced = frame },
    info: () => ({ ...view.info(), people: people?.count ?? 0, shadows: view.shadows }),
    loseContext: () => view.loseContext(),
    dispose() {
      this.leave()
      loop.dispose()
      input.dispose()
      clearPlace()
      if (who) { view.scene.remove(who.body.root); who.body.dispose() }
      pebbles.dispose()
      view.dispose()
    },
  }
}
export type Game = ReturnType<typeof createGame>
