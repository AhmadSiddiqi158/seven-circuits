import type { PlaceMap } from '../../types.ts'
import { AWAY, QIBLAH, area, box, circle, zone } from '../plan.ts'

/** Twelve to choose from, though only seven are needed. */
export const PEBBLES = [[4, -1], [7, 1], [10.5, 0], [13, -2.5], [5.5, -4.5], [8.5, -3], [11, -5.5], [14, -6.5], [4, -8], [7, -8.5], [10, -9], [12.8, -10]] as const
export const STONES = [[2, -4.5], [9, -6.2], [15.5, -0.5], [6, -11.5]] as const
export const LAMPS = [[-14, 10], [12, 9], [-15, -10], [16, -15], [-3, -19]] as const

/** Rocks to walk round: x, z and radius. */
export const ROCKS = [[-21, -5, 0.9], [-22.4, -3.6, 0.5], [21.5, 4, 0.8], [20.4, 5.3, 0.45], [19.5, -10.5, 0.6], [-11, -18.5, 0.55], [17.5, 17, 0.7], [-20.5, 16, 0.75], [1.5, 3.5, 0.4]] as const
/** Travel bags beside the mats. */
export const BAGS = [[-12.3, -1.9], [-6, -2.3], [-19.4, 5.6], [17.6, 10.4], [7.2, 14.8]] as const
export const BUS = { x: 0, z: -23.5 }

export const map: PlaceMap = {
  id: 'muzdalifah',
  bounds: area(50, 50),
  spawn: { x: 0, z: 20, heading: AWAY },
  colliders: [
    ...LAMPS.map(([x, z]) => circle(x, z, 0.25)),
    ...STONES.map(([x, z]) => circle(x, z, 0.35)),
    ...ROCKS.map(([x, z, r]) => circle(x, z, r)),
    ...BAGS.map(([x, z]) => circle(x, z, 0.28)),
    box(BUS.x, BUS.z, 10, 2.5),
  ],
  zones: {
    prayer: zone(-6, 8, 2.2, 'the prayer carpet', QIBLAH),
    pebbles: zone(8.5, -5, 7, 'the stony ground'),
    ...Object.fromEntries(PEBBLES.map(([x, z], i) => [`pebble${i + 1}`, zone(x, z, 1.1, 'a small pebble')])),
    ...Object.fromEntries(STONES.map(([x, z], i) => [`stone${i + 1}`, zone(x, z, 1.1, 'a large stone')])),
    rest: zone(-9, 0, 1, 'your sleeping mat', QIBLAH),              // asleep on the right side, facing it
    mashar: zone(-4, -13, 2.5, 'the place of remembrance', QIBLAH),
  },
  paths: {},
}
