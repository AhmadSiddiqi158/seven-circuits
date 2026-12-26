// The road to Makkah, the paths beside it, the lamps and the place to pray.
import { PlaneGeometry, type ColorRepresentation } from 'three'
import type { Vec2 } from '../../types.ts'
import { addBag } from '../shared/camp.ts'
import { placed } from '../shared/kit.ts'
import { addRoad } from '../shared/land.ts'
import { groundShade, lampPool, type Outdoors } from '../shared/outdoors.ts'
import { addCarpet, addLampPost, addRopePosts } from '../shared/props.ts'
import { seeded } from '../shared/textures.ts'
import { BUS, HUT, LAMPS, LINE, PRAYER, WASH, map } from './map.ts'

const ROAD = { half: 3, crossing: 5.4 }
const COLOURS = { road: '#a39c92', line: '#efe6d2', slab: ['#e3d5ba', '#d9c8a8', '#eadec8'] }

/** True where a road leaves the map, so no stones are laid there. */
export const onRoad = ({ x, z }: Vec2): boolean =>
  (z > 0 && Math.abs(x) < ROAD.half + 0.5) || (Math.abs(x) > 19 && Math.abs(z - BUS.z) < ROAD.crossing / 2 + 0.4)

export function addRoads({ ground, things, metal, glow, hour }: Outdoors): void {
  const lay = (w: number, d: number, x: number, z: number, y: number, colour: ColorRepresentation, turn = 0) =>
    ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), colour, { at: { x, y, z, turn } })
  addRoad(ground, things, BUS.z, ROAD.crossing, map.bounds, { road: COLOURS.road, line: COLOURS.line })

  // The road people arrive on. It ends where it meets the other one.
  const end = BUS.z + ROAD.crossing / 2, long = 130, parts = 20
  for (let i = 0; i < parts; i++) {
    const d = (long - end) / parts
    ground.add(new PlaneGeometry(ROAD.half * 2, d).rotateX(-Math.PI / 2), COLOURS.road, { at: { x: 0, y: 0.007, z: end + (i + 0.5) * d }, tone: () => 0.97 + 0.03 * Math.sin(i * 2.4) })
  }
  for (const side of [-1, 1]) {
    lay(0.55, long - end, side * (ROAD.half + 0.2), (long + end) / 2, 0.004, '#cbb48e')
    lay(0.12, long - end, side * (ROAD.half - 0.25), (long + end) / 2, 0.014, COLOURS.line)
  }
  for (let z = LINE.z + 2.2; z < 90; z += 3) lay(0.14, 1.4, 0, z, 0.014, COLOURS.line)
  addRopePosts(metal, things, [-3, -1, 1, 3].map((x) => ({ x, z: map.bounds.maxZ + 0.1 })), { post: '#c49b4a', rope: '#8c2f3c' })

  // Slabs lead from the road to the washing place and to the changing room.
  const random = seeded(9)
  const slabs = (x0: number, x1: number, z0: number, z1: number) => {
    const nx = Math.max(1, Math.round((x1 - x0) / 1.05)), nz = Math.max(1, Math.round((z1 - z0) / 1.05)), w = (x1 - x0) / nx, d = (z1 - z0) / nz
    lay(x1 - x0 + 0.2, z1 - z0 + 0.2, (x0 + x1) / 2, (z0 + z1) / 2, 0.005, '#bfa67f')
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      lay(w - 0.07, d - 0.07, x0 + (i + 0.5) * w, z0 + (j + 0.5) * d, 0.011, COLOURS.slab[Math.floor(random() * 3)]!)
    }
  }
  slabs(-7.4, -ROAD.half - 0.5, 1, 3)
  slabs(WASH.x - 1.6, -7.4, -1, 5)
  slabs(ROAD.half + 0.5, HUT.x - HUT.size / 2 - 2.2, 1, 3)
  slabs(HUT.x - HUT.size / 2 - 2.2, HUT.x - HUT.size / 2, -0.4, 4.4)
  slabs(PRAYER.x - 0.6, PRAYER.x + 0.6, PRAYER.z + 2.3, 1)
  if (hour.lamps > 0) for (const at of LAMPS) lampPool(glow, at, 8, 0.4 * hour.lamps)
}

export function addLamps({ metal, lamps, shade }: Outdoors): void {
  for (const at of LAMPS) {
    addLampPost(metal, lamps, at, 4.2, { post: '#6d6a63', glass: '#ffffff' })
    groundShade(shade, at, 0.25, 0.9, 0.4)
  }
}

/** Carpets laid beside the road, facing the qiblah. */
export function addPrayerPlace({ ground, shade }: Outdoors): void {
  addCarpet(ground, 5, 2, { field: '#94494d', line: '#d9bd8e' }, placed({ ...PRAYER, y: 0.018 }))
  const edge = (x0: number, x1: number, z0: number, z1: number): Vec2[] => [{ x: x0, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }, { x: x1, z: z0 }]
  const { x, z } = PRAYER
  shade.fade(edge(x - 2.1, x + 2.1, z - 1.45, z + 1.45), edge(x - 2.4, x + 2.4, z - 1.75, z + 1.75), 0.25)
}

/** Bags on the roof rack of the bus. */
export function addBags({ things }: Outdoors): void {
  for (const [colour, bx, turn] of [['#7d4f58', -2.65, 0.3], ['#47727a', -1.75, -0.2], ['#b08a4c', -0.8, 0.5]] as const) {
    addBag(things, placed({ x: bx, y: 3.16, z: BUS.z, turn, scale: 1.25 }), colour)
  }
}
