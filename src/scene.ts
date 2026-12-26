// One place with its light and its people, built from our own code. The game and the film both use it.
import { createPeople, type People } from './world/people.ts'
import type { Act, Ground, Place, PlaceMap, PlaceModule } from './types.ts'

const PLACES = import.meta.glob<{ place: PlaceModule }>('./world/*/index.ts')

export type SceneOptions = { low: boolean; calm: boolean; halvings: number; clear?: readonly Clear[] }
/** A spot that the crowd walks around. */
export type Clear = { x: number; z: number; r: number }
export type SceneSet = { readonly place: Place; readonly people: People; readonly ground: { ground?: Ground }; dispose(): void }

export async function loadPlace(id: PlaceMap['id']): Promise<PlaceModule> {
  const load = PLACES[`./world/${id}/index.ts`]
  if (!load) throw new Error(`No 3D place for ${id}`)
  return (await load()).place
}

export function buildSet(module: PlaceModule, act: Act, { low, calm, halvings, clear = [] }: SceneOptions): SceneSet {
  const quality = low ? 'low' : 'high'
  const place = module.create({ quality, reducedMotion: calm, time: act.time })
  const ground = place.heightAt ? { ground: place.heightAt } : {}
  const people = createPeople(module.map, act, { quality, still: calm, few: Math.min(innerWidth, innerHeight) < 600, halvings, clear, ...ground })
  return { place, people, ground, dispose() { place.dispose(); people.dispose() } }
}
