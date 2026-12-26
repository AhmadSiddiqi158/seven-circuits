// Shows any second of a film in the 3D world. The next place is built ahead of time, so a cut never waits for it.
import { createPilgrim, type Pilgrim } from '../characters/pilgrim.ts'
import { THROW_RELEASE } from '../characters/poses.ts'
import { castSegment } from '../engine/collision.ts'
import { createGoal, type Goal } from '../engine/markers.ts'
import { lerp, smoothstep } from '../engine/maths.ts'
import type { View as Canvas } from '../engine/renderer.ts'
import { buildSet, loadPlace, type Clear, type SceneOptions, type SceneSet } from '../scene.ts'
import { createPebbles } from '../thrown.ts'
import type { Collider, Outfit, PilgrimId, PlaceMap, Zone } from '../types.ts'
import { actOf, begun, setOf, type Cut, type Shot } from './film.ts'
import { lensOf, stopIn, trackOf, type Track } from './track.ts'

const UPRIGHT = { far: 1.12, fov: 12 }                               // a phone held upright sees less to the sides
const UNHURRIED = 3.4                                               // metres a second: women and girls walk at their normal pace
const PERSON = 1.9                                                  // metres, with a little air
const FILL = 0.8                                                    // most of the free height a person may take up
const HIGH = 7                                                      // from up here the pilgrim is small, so a ring shows where they are
const NEAREST = 0.25                                                // share of the camera's distance kept when a wall is close

export interface FilmStage {
  /** Builds the place of a coming shot, without showing it. The place of `now` stays too; any other is let go. */
  prepare(shot: Shot, now?: Shot): Promise<void>
  /** Resolves when the shot can be drawn. The last picture stays until then. */
  show(cut: Cut, seconds: number): Promise<void>
  /** Draws the shot at `seconds` from its start. `dt` is how far film time moved: 0 while paused.
   *  `real` is how long this frame really took, which decides whether the picture has to get simpler. */
  draw(seconds: number, dt: number, real?: number): void
  /** The last picture again, after the canvas was emptied. */
  redraw(): void
  /** Someone else walks from here on. */
  setPilgrim(id: PilgrimId): void
  /** Half as many people, on a device that is slow. */
  thin(): void
  /** The part of the canvas that words cover, in pixels. The pilgrim is framed in what is left. */
  setCover(cover: { top: number; bottom: number; right: number }): void
  dispose(): void
}

export function createFilmStage(view: Canvas, options: { scene(): SceneOptions; pilgrim: PilgrimId; shots: readonly Shot[] }): FilmStage {
  const { camera, scene } = view
  const sets = new Map<string, Promise<SceneSet>>()
  const pebbles = createPebbles(scene)
  let body: Pilgrim | null = null
  let shown: { key: string; set: SceneSet; shot: Shot; length: number; track: Track; tall: readonly Collider[]; goal: Zone | null } | null = null
  let { pilgrim } = options
  const fastest = (): number => (pilgrim === 'nadia' || pilgrim === 'hana' ? UNHURRIED : Infinity)
  const ring: Goal = createGoal({ colors: 'night', reducedMotion: true })
  scene.add(ring.root)
  let clock = 0, posed = -1, thrown = -1, taken = -1
  let turn = 0, gone = false
  let cover = { top: 0, bottom: 0, right: 0 }

  function build(shot: Shot): Promise<SceneSet> {
    const key = setOf(shot)
    let set = sets.get(key)
    if (!set) {
      const act = actOf(shot)
      set = loadPlace(act.place).then(async (module) => {
        const clear = options.shots.filter((s) => setOf(s) === key).flatMap((s) => clearFor(s, module.map))
        const made = buildSet(module, act, { ...options.scene(), clear })
        await view.warm(made.place.root)
        return made
      })
      sets.set(key, set)
      set.catch(() => sets.delete(key))                             // tried again next time
    }
    return set
  }
  /** Keeps two places at most: the one on screen and one other. */
  function forget(keep: readonly string[]): void {
    for (const [key, set] of sets) {
      if (keep.includes(key)) continue
      sets.delete(key)
      void set.then((s) => s.dispose(), () => {})
    }
  }

  function enter(outfit: Outfit): Pilgrim {
    if (body) { scene.remove(body.root); body.dispose() }
    body = createPilgrim({ id: pilgrim, outfit, quality: options.scene().low ? 'low' : 'high' })
    scene.add(body.root)
    posed = -1
    return body
  }

  return {
    async prepare(shot, now) {
      turn++                                                       // a picture asked for earlier is no longer wanted
      forget([setOf(shot), ...(now ? [setOf(now)] : []), ...(shown ? [shown.key] : [])])
      await build(shot)
    },
    async show({ shot, seconds: length }, seconds) {
      const mine = ++turn
      const key = setOf(shot)
      const set = await build(shot)
      if (gone || mine !== turn) return
      const act = actOf(shot)
      if (shown?.set !== set) {
        if (shown) scene.remove(shown.set.place.root, shown.set.people.root)
        scene.add(set.place.root, set.people.root)
        view.setTime(act.time)
      }
      set.people.setAct(act)
      set.people.showGuide(!shot.alone && !shot.view.sweep && shot.view.high < HIGH && !('ring' in shot.walk))
      const walker = body ?? enter(act.outfit)
      walker.setOutfit(act.outfit)
      walker.setPose('stand')
      pebbles.clear()
      const { map } = set.place
      shown = { key, set, shot, length, track: trackOf(shot, map, fastest()), goal: goalOf(shot, map), tall: (set.place.tall ?? map.colliders).filter((c) => (c.shape === 'circle' ? c.r : Math.max(c.halfX, c.halfZ)) >= 0.8) }
      clock = seconds
      posed = -1
      thrown = begun(shot.throws?.at ?? [], (at) => at + THROW_RELEASE, seconds)
      taken = -1
    },
    draw(seconds, dt, real = 0) {
      if (!shown || !body) return
      const { shot, length, track, set, tall, goal } = shown
      const { calm } = options.scene()
      const t = calm ? length / 2 : seconds                        // reduced movement: one still picture, half way through
      clock = seconds
      const spot = track.at(t)
      const height = set.place.heightAt?.(spot.pos) ?? 0

      const pose = begun(shot.poses ?? [], ([at]) => at, t)
      if (pose !== posed) { posed = pose; body.setPose(shot.poses?.[pose]?.[1] ?? 'stand') }
      const take = begun(shot.takes ?? [], ([at]) => at, clock)
      for (; taken < take; taken++) set.place.setTaken?.(shot.takes![taken + 1]![1])
      const pillar = shot.throws && set.place.map.pillars?.[shot.throws.pillar]
      const release = begun(shot.throws?.at ?? [], (at) => at + THROW_RELEASE, clock)
      if (release !== thrown) {
        if (release > thrown && pillar && !calm) void pebbles.throw({ ...spot.pos }, pillar)
        thrown = release
      }

      body.root.position.set(spot.pos.x, height, spot.pos.z)
      body.root.rotation.y = spot.heading
      body.setSpeed(calm ? 0 : spot.speed)
      body.update(calm ? 5 : dt)                                    // long enough to settle in the pose
      pebbles.update(dt)
      set.people.update(dt, spot.pos, spot.heading, goal)
      set.place.update(dt, spot.pos)

      const upright = smoothstep(1 / camera.aspect, 1, 1.5)
      const { far, high, fov, aim } = shot.view
      const { clientWidth: w, clientHeight: h } = view.canvas
      camera.fov = fov + UPRIGHT.fov * upright
      // With many words on the screen the camera stands further back, so the whole person fits in what is left.
      const room = Math.max(60, h - cover.bottom - cover.top), wide = lerp(1, UPRIGHT.far, upright)
      const seen = (PERSON * h) / (2 * wide * Math.hypot(far, high - aim) * Math.tan((camera.fov * Math.PI) / 360))
      const bigger = wide * Math.min(3, Math.max(1, seen / (FILL * room)))
      // Looking ahead moves the person down the screen, which a small picture has no room for.
      const ahead = (shot.view.ahead ?? 0) * smoothstep(room, 150, 420)
      const { from, to } = lensOf({ ...shot, view: { ...shot.view, ahead, far: far * bigger, high: aim + (high - aim) * bigger } }, { pos: spot.pos, heading: track.easy(t) }, t / length, height)
      const free = Math.max(NEAREST, castSegment(spot.pos, { x: from[0], z: from[2] }, tall, 0.35))
      from[0] = lerp(spot.pos.x, from[0], free)
      from[2] = lerp(spot.pos.z, from[2], free)
      if (calm || high > HIGH) ring.show(spot.pos, { radius: 1.3, pin: calm })
      else ring.hide()
      ring.update(dt)
      camera.setViewOffset(w, h, cover.right / 2, (cover.bottom - cover.top) / 2, w, h)
      camera.updateProjectionMatrix()
      camera.position.set(...from)
      camera.lookAt(...to)
      view.render(spot.pos, real, height)
    },
    setPilgrim(id) {
      pilgrim = id
      if (!shown) return
      enter(actOf(shown.shot).outfit)
      shown.track = trackOf(shown.shot, shown.set.place.map, fastest())
      this.draw(clock, 0)                                          // takes up the pose, which then needs a moment to settle
      body?.update(2)
      this.draw(clock, 0)
    },
    redraw() { this.draw(clock, 0) },
    thin() { if (shown) shown.set.people.thin() },
    setCover(next) { cover = next },
    dispose() {
      gone = true
      turn++
      if (shown) scene.remove(shown.set.place.root, shown.set.people.root)
      forget([])
      if (body) { scene.remove(body.root); body.dispose() }
      scene.remove(ring.root)
      ring.dispose()
      pebbles.dispose()
      camera.clearViewOffset()
      shown = body = null
    },
  }
}

/** Keeps the crowd off the way the pilgrim takes in a shot. The tawaf ring is left out: the crowd already walks outside it. */
function clearFor(shot: Shot, map: PlaceMap): Clear[] {
  if ('ring' in shot.walk) return []
  const track = trackOf(shot, map)
  const end = track.at(Infinity).pos
  const along = Array.from({ length: Math.floor(track.metres / 2) }, (_, i) => ({ ...track.at((i * 2) / (shot.pace ?? 1.7)).pos, r: 1.4 }))
  return [...along, { ...end, r: 2.4 }]
}
/** Where Salma waits: beside the last stop. */
function goalOf(shot: Shot, map: PlaceMap): Zone | null {
  if ('ring' in shot.walk) return null
  const last = shot.walk.at(-1)!
  return map.zones[last] ?? { ...stopIn(map, last), r: 1.5, label: '', ...(shot.face ? { face: stopIn(map, shot.face) } : {}) }
}
