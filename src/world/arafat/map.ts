import type { PlaceMap } from '../../types.ts'
import { AWAY, QIBLAH, area, box, circle, zone } from '../plan.ts'

export const HILL = { x: 20, z: -24, r: 9 }
export const BOARDS = [-32, -24, -16, -8, 8, 16, 24, 32]
export const SHADES = [[-24, -10], [-22, 4], [22, 2], [-10, -26]] as const

export const POLES = [[-3, -2], [3, -2], [-3, 2], [3, 2]] as const
/** Trees that stand inside the map: x, z and height. */
export const TREES = [[-30.5, -18, 5.4], [31, -6, 5], [-29.5, 21, 5.6], [29.5, 22, 5.2], [-19, -32, 4.8]] as const
export const BUS = { x: 10, z: 33 }

export const map: PlaceMap = {
  id: 'arafat',
  bounds: area(72, 72),
  spawn: { x: 0, z: 28, heading: AWAY },
  colliders: [
    circle(HILL.x, HILL.z, HILL.r),
    ...BOARDS.map((x) => box(x, 14, 2, 0.4)),
    ...SHADES.flatMap(([x, z]) => POLES.map(([dx, dz]) => circle(x + dx, z + dz, 0.15))),
    ...TREES.map(([x, z]) => circle(x, z, 0.25)),
    box(BUS.x, BUS.z, 10, 2.5),
  ],
  zones: {
    boundary: zone(0, 11, 4, 'Arafat, past the yellow signs', QIBLAH),
    prayer: zone(-10, 0, 2.5, 'the prayer rows', QIBLAH),
    stand: zone(0, -12, 11, 'any open place inside Arafat', QIBLAH),
    leave: zone(5.5, 29.4, 3, 'the bus', BUS),
  },
  paths: {},
}
