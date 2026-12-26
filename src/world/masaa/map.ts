import type { PlaceMap } from '../../types.ts'
import { AWAY, box, circle, zone } from '../plan.ts'
import { CHAIRS, END, HAIR, HALF, HILL, POSTS, SCREEN, WALL } from './layout.ts'

const KAABA = { x: -1000, z: 0 }
const { minX, maxX, minZ, maxZ } = HAIR
const side = (from: number, to: number) => box(HALF + WALL / 2, (from + to) / 2, WALL, to - from)

export const map: PlaceMap = {
  id: 'masaa',
  bounds: { minX: -HALF, maxX, minZ: -END, maxZ: END },             // the hair room opens off the Marwah end
  spawn: { x: 0, z: 25, heading: 0 },
  spawns: { U7: { x: 2, z: -31, heading: AWAY / 2 } },
  colliders: [
    side(HAIR.door.to, END), side(-END, HAIR.door.from),            // right wall, with the arch of the hair room
    box((minX + maxX) / 2, maxZ + 0.4, maxX - minX, 0.8), box((minX + maxX) / 2, minZ - 0.4, maxX - minX, 0.8),
    ...[1, -1].map((s) => box(0, s * (HILL.rocks + END) / 2, HALF * 2, END - HILL.rocks)), // the rocks of Safa and Marwah, behind low rails
    ...POSTS.map((z) => box(0, z, 0.8, 0.8)),                       // lamp posts between the two lanes
    ...CHAIRS.map(({ x, z }) => circle(x, z, 0.5)),
    ...CHAIRS.map(({ z }) => box(maxX - 0.2, z, 0.4, 1.9)),         // shelves under the mirrors
    box(SCREEN.x, SCREEN.z, SCREEN.width, 0.3),
  ],
  zones: {
    safa: zone(0, 35, 6, 'Safa', KAABA),
    marwah: zone(0, -35, 6, 'Marwah', KAABA),
    green: zone(0, 12, 8, 'the green markers'),
    barber: zone(10, -33, 2.2, 'the hair room', { x: 14, z: -33 }),
  },
  paths: {},
}
