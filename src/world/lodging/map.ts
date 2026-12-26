import type { PlaceMap } from '../../types.ts'
import { AWAY, QIBLAH, area, box, circle, zone } from '../plan.ts'

export const ROOM = { halfX: 7, halfZ: 6 }
export const BASIN = { x: -6, z: -1, width: 2, depth: 3 }
export const WARDROBE = { x: 6, z: -1, width: 2, depth: 3 }
export const BEDS = [{ x: -5.6, z: 4 }, { x: 5.6, z: 4 }] as const
export const BED = { width: 2.8, depth: 1.8 }
export const DOOR = { half: 0.95 }
export const WINDOWS = [-3.9, 3.9] as const
export const PLANTS = [{ x: -6.3, z: -5.3 }, { x: 6.3, z: -5.3 }] as const

export const map: PlaceMap = {
  id: 'lodging',
  bounds: area(ROOM.halfX * 2, ROOM.halfZ * 2),
  spawn: { x: 0, z: 3.5, heading: AWAY },
  colliders: [
    box(BASIN.x, BASIN.z, BASIN.width, BASIN.depth),
    box(WARDROBE.x, WARDROBE.z, WARDROBE.width, WARDROBE.depth),
    ...BEDS.map(({ x, z }) => box(x, z, BED.width, BED.depth)),
    ...PLANTS.map(({ x, z }) => circle(x, z, 0.4)),
  ],
  zones: {
    wash: zone(-3.9, -1, 1.5, 'the washbasin', { x: -6, z: -1 }),
    clothes: zone(3.9, -1, 1.5, 'the wardrobe', { x: 6, z: -1 }),
    prayer: zone(0, -1, 1.5, 'the carpet', QIBLAH),
    road: zone(0, -4.6, 1.4, 'the door', { x: 0, z: -8 }),
  },
  paths: {},
}
