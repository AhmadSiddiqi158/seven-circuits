import type { PlaceId, PlaceMap } from '../types.ts'
import type { Stage } from './controller.ts'

const MAPS = import.meta.glob<{ map: PlaceMap }>('../world/*/map.ts')

export async function loadMap(place: PlaceId): Promise<PlaceMap> {
  const load = MAPS[`../world/${place}/map.ts`]
  if (!load) throw new Error(`No map for ${place}`)
  return (await load()).map
}

/** A step without the 3D world: nothing to walk to, and nothing to wait for. */
export const createTextStage = (ask: Stage['ask']): Stage => ({
  loadMap, ask, walks: false, enterAct: async () => {}, perform: async () => {}, throwAt: async () => {}, taken() {},
})
