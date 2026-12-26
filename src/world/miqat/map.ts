import type { PlaceMap } from '../../types.ts'
import { AWAY, QIBLAH, area, box, circle, zone } from '../plan.ts'

export const PALMS = [[-16, 12], [-14, -8], [-17, -4], [16, 13], [15, -7], [17, -14]] as const
export const WASH = { x: -11.5, z: 2, width: 1, depth: 4 }
/** Poles that carry the shade over the washing place. */
export const POLES = [-12.8, -10.2].flatMap((x) => [-0.7, 4.7].map((z) => ({ x, z })))
export const JAR = { x: -11.5, z: 5.7, r: 0.4 }
export const HUT = { x: 12.5, z: 2, size: 5 }
export const LINE = { z: -12, post: 3.6 }
export const BUS = { x: 0, z: -19 }
export const LAMPS = [{ x: -5.2, z: -4.6 }, { x: 9.6, z: -2.4 }] as const
export const PRAYER = { x: 6.2, z: -5.4 }

export const map: PlaceMap = {
  id: 'miqat',
  bounds: area(40, 44),
  spawn: { x: 0, z: 14, heading: AWAY },
  colliders: [
    box(WASH.x, WASH.z, WASH.width, WASH.depth),
    ...POLES.map(({ x, z }) => circle(x, z, 0.15)),
    circle(JAR.x, JAR.z, JAR.r),
    box(HUT.x, HUT.z, HUT.size, HUT.size),                          // changing room
    box(BUS.x, BUS.z, 10, 2.5),
    circle(-LINE.post, LINE.z, 0.3), circle(LINE.post, LINE.z, 0.3),
    ...LAMPS.map(({ x, z }) => circle(x, z, 0.3)),
    ...PALMS.map(([x, z]) => circle(x, z, 0.4)),
  ],
  zones: {
    wash: zone(-9, 2, 2.2, 'the washing place', { x: -12, z: 2 }),
    clothes: zone(8.4, 2, 2.2, 'the changing room', { x: 12, z: 2 }),
    prayer: zone(PRAYER.x, PRAYER.z, 2.2, 'Salma', QIBLAH),         // beside the road, not on it
    road: zone(0, -9, 2.5, 'the miqat line', { x: 0, z: -20 }),
  },
  paths: {},
}
