import type { PlaceMap, Vec2 } from '../../types.ts'
import { AWAY, QIBLAH, area, box, circle, zone } from '../plan.ts'

/** The family's tent is at 0, 0 and stands open; the others are closed. */
export const TENTS: readonly Vec2[] = [-14, -7, 0, 7, 14].flatMap((x) => [-21, -14, -7, 0].map((z) => ({ x, z }))).filter(({ x, z }) => x !== 0 || z !== 0)
export const FAMILIES: readonly Vec2[] = [{ x: -5, z: 12 }, { x: 2, z: 18 }, { x: 8, z: 11 }]
/** Kept out of the line between each start and the two signs. */
export const LAMPS: readonly Vec2[] = [{ x: -10.4, z: 6.4 }, { x: 10.4, z: 6.4 }, { x: -19.8, z: 21.4 }, { x: 19.8, z: 21.4 }]
export const COOLER = { x: -1.62, z: 1.45, width: 0.46, depth: 0.74 }

export const map: PlaceMap = {
  id: 'mina',
  bounds: area(46, 54),
  spawn: { x: 0, z: 24, heading: AWAY },
  spawns: { H5: { x: -4, z: 23, heading: AWAY }, H6: { x: 6, z: 21, heading: AWAY } },
  colliders: [
    ...TENTS.map(({ x, z }) => box(x, z, 4.2, 4.2)),
    box(-2.1, 0, 0.2, 4.2), box(2.1, 0, 0.2, 4.2), box(0, -2.1, 4.2, 0.2),
    box(-15, 12.4, 7, 2.4),                                         // sacrifice office
    box(15, 12.4, 6, 2.4),                                          // hair room
    ...FAMILIES.map(({ x, z }) => circle(x, z, 0.9)),
    ...LAMPS.map(({ x, z }) => box(x, z, 0.5, 0.5)),
    box(COOLER.x, COOLER.z, COOLER.width, COOLER.depth),
  ],
  zones: {
    prayer: zone(0, 5, 2, 'the prayer carpet', QIBLAH),
    tent: zone(0, -0.25, 0.6, 'your tent', QIBLAH),                 // the middle mat, with room for Salma at its foot
    office: zone(-15, 15.4, 2.2, 'the sacrifice office', { x: -15, z: 12 }),
    barber: zone(15, 15.4, 2.2, 'the hair room', { x: 15, z: 12 }),
    ...Object.fromEntries(FAMILIES.map((at, i) => [`food${i + 1}`, zone(at.x, at.z + 1.9, 1.8, ['the first family', 'the next family', 'the last family'][i]!, at)])),
  },
  paths: {},
}
