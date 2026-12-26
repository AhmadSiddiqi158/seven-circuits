// The people around the pilgrim: Salma, who waits at the next goal, and the other pilgrims.
import { Group } from 'three'
import { createCrowd, type Crowd, type CrowdLayout } from '../characters/crowd.ts'
import { createGuide } from '../characters/guide.ts'
import { overlaps } from '../engine/collision.ts'
import { findRoute } from '../journey/route.ts'
import { POSTS } from './masaa/layout.ts'
import type { Act, Ground, PlaceId, PlaceMap, Vec2, Zone } from '../types.ts'

type Gathering = { count: number; layout: CrowdLayout; avoid?: { x: number; z: number; r: number }[] }
const QIBLAH_AHEAD = Math.PI
const rows = (x: number, z: number, columns: number, count: number, pose: 'stand' | 'sit', heading = QIBLAH_AHEAD, gap = 1.3): Gathering =>
  ({ count, layout: { kind: 'rows', centre: { x, z }, heading, columns, gap, pose } })

/** Who else is there, at full quality. Everyone is an ordinary invented pilgrim. */
const CROWDS: Partial<Record<PlaceId, (map: PlaceMap) => Gathering[]>> = {
  miqat: () => [rows(8, 11, 3, 6, 'stand', -2.4)],
  haram: (map) => [{
    count: 110, layout: { kind: 'ring', ring: map.circuit!.ring, inner: 1.12, outer: 1.95 },
    avoid: [{ x: 17, z: -0.5, r: 1.8 }, { x: 21, z: -0.5, r: 3 }],
  }],
  masaa: () => [{
    count: 60, layout: { kind: 'lane', from: { x: 0, z: -29 }, to: { x: 0, z: 29 }, width: 11 },
    avoid: POSTS.map((z) => ({ x: 0, z, r: 1 })),
  }],
  mina: () => [
    rows(-5, 11.6, 2, 3, 'sit', 0), rows(2, 17.6, 2, 3, 'sit', 0), rows(8, 10.6, 2, 3, 'sit', 0),
    { count: 14, layout: { kind: 'lane', from: { x: -20, z: 8 }, to: { x: 20, z: 8 }, width: 2.4 } },
  ],
  arafat: () => [
    rows(-10, -6, 7, 21, 'stand'), rows(12, -4, 5, 14, 'stand'), rows(4, -22, 6, 16, 'stand'), rows(-24, -10, 3, 6, 'sit', 0.6), rows(22, 2, 3, 6, 'sit', -0.6),
  ],
  muzdalifah: () => [rows(-16, 3, 4, 12, 'sit'), rows(17, 5, 4, 8, 'sit'), rows(-12, -14, 4, 10, 'stand'), rows(9, -17, 4, 8, 'stand')],
  jamarat: () => [{ count: 46, layout: { kind: 'lane', from: { x: 9.5, z: 54 }, to: { x: 9.5, z: -54 }, width: 4.5 } }],
}

export interface People {
  readonly root: Group
  readonly count: number
  setAct(act: Act): void
  /** Salma is there unless this turns her off. */
  showGuide(on: boolean): void
  /** Takes some people away when drawing is slow. */
  thin(): void
  update(dt: number, player: Vec2, heading: number, goal: Zone | null): void
  dispose(): void
}

/** Beside the goal rather than in it, and never between the pilgrim and what they face. */
export function besideGoal(map: PlaceMap, goal: Zone): Vec2 {
  const face = goal.face ? Math.atan2(goal.face.x - goal.x, goal.face.z - goal.z) : Math.PI
  const away = Math.min(goal.r, 3) + 0.9
  for (const turn of [Math.PI / 2, -Math.PI / 2, 2.2, -2.2, Math.PI, 1, -1, 0]) {
    const at = { x: goal.x + Math.sin(face + turn) * away, z: goal.z + Math.cos(face + turn) * away }
    const { minX, maxX, minZ, maxZ } = map.bounds
    if (at.x > minX + 0.5 && at.x < maxX - 0.5 && at.z > minZ + 0.5 && at.z < maxZ - 0.5 && !overlaps(at, 0.5, map.colliders)) return at
  }
  return { x: goal.x, z: goal.z }
}

export function createPeople(map: PlaceMap, first: Act, options: { quality: 'low' | 'high'; still: boolean; few: boolean; halvings: number; ground?: Ground; clear?: readonly { x: number; z: number; r: number }[] }): People {
  const root = new Group()
  const ground = options.ground ? { ground: options.ground } : {}
  const guide = createGuide({ quality: options.quality, ...ground })
  root.add(guide.root)
  let goalNow: Zone | null = null
  let fresh = true
  let trip = 0
  let crowds: Crowd[] = []
  let clothes: 'ihram' | 'everyday' | null = null
  let { halvings } = options                                       // how often a slow device has asked for a smaller crowd

  function gather(act: Act): void {
    const wear = act.outfit === 'everyday' && act.place !== 'miqat' ? 'everyday' : 'ihram'
    if (wear === clothes) return
    clothes = wear
    for (const crowd of crowds) { root.remove(crowd.root); crowd.dispose() }
    const share = options.quality === 'low' ? 0.25 : options.few ? 0.4 : 1
    crowds = (CROWDS[map.id]?.(map) ?? []).map(({ count, layout, avoid }, i) =>
      createCrowd({ count: Math.max(1, Math.round((count * share) / 2 ** halvings)), seed: i + 11, layout, clothes: wear, ...ground, avoid: [...(avoid ?? []), ...(options.clear ?? [])] }))
    for (const crowd of crowds) root.add(crowd.root)
  }
  gather(first)

  async function lead(to: Vec2): Promise<void> {
    const mine = ++trip
    const from = { x: guide.root.position.x, z: guide.root.position.z }
    if (fresh || options.still || Math.hypot(to.x - from.x, to.z - from.z) > 40) {
      guide.root.position.set(to.x, 0, to.z)
      fresh = false
      return
    }
    for (const point of findRoute(map, from, to).slice(1)) if (!(await guide.walkTo(point)) || mine !== trip) return
  }

  return {
    root,
    get count() { return crowds.reduce((sum, crowd) => sum + crowd.count, 1) },
    setAct(act) { goalNow = null; fresh = true; gather(act) },
    showGuide(on) { guide.root.visible = on },
    thin() { halvings++; for (const crowd of crowds) crowd.setCount(Math.floor(crowd.count / 2)) },
    update(dt, player, heading, goal) {
      if (!options.still) for (const crowd of crowds) crowd.update(dt, player, heading)
      if (goal && goal !== goalNow) { goalNow = goal; void lead(besideGoal(map, goal)) }
      if (!guide.walking) guide.face(player)
      guide.update(dt)
    },
    dispose() { trip++; guide.dispose(); for (const crowd of crowds) crowd.dispose() },
  }
}
