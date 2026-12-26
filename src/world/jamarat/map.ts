import type { PlaceMap } from '../../types.ts'
import { AWAY, QIBLAH, area, box, circle, zone } from '../plan.ts'

/** Long side along z. Made different sizes so that the order is easy to read. */
export const PILLARS = {
  small: { x: 0, z: 20, length: 8, height: 5 },
  middle: { x: 0, z: -10, length: 10, height: 6 },
  aqabah: { x: 0, z: -42, length: 14, height: 8 },
} as const
export const BASIN = { side: 2.4, end: 1.8 }                         // from the wall's middle, and from its ends
const entries = Object.entries(PILLARS)
const LABELS = { small: 'the small pillar', middle: 'the middle pillar', aqabah: 'the largest pillar' } as const

export const map: PlaceMap = {
  id: 'jamarat',
  bounds: area(26, 118),
  spawn: { x: 6, z: 48, heading: AWAY },                             // to the right, so the three walls stand side by side in view
  // Each basin is an oval: a box with a round end on both sides.
  colliders: entries.flatMap(([, p]) => {
    const straight = p.length / 2 + BASIN.end - BASIN.side
    return [box(p.x, p.z, BASIN.side * 2, straight * 2), circle(p.x, p.z - straight, BASIN.side), circle(p.x, p.z + straight, BASIN.side)]
  }),
  pillars: Object.fromEntries(entries.map(([name, p]) => [name, { x: p.x, z: p.z, height: p.height, length: p.length }])),
  zones: {
    ...Object.fromEntries(entries.map(([name, p]) => [name, zone(p.x, p.z, p.length / 2 + 6, LABELS[name as keyof typeof LABELS], p)])),
    smallDua: zone(-9, 7, 2.5, 'a quiet place to make dua', QIBLAH),
    middleDua: zone(-9, -24, 2.5, 'a quiet place to make dua', QIBLAH),
  },
  paths: {},
}
