// An open place with buildings in it: the batches of outdoors.ts, and two more for walls and covered rooms.
import { DoubleSide, Group, MeshBasicMaterial } from 'three'
import type { PlaceOptions, Vec2 } from '../../types.ts'
import { Batch } from './kit.ts'
import { dayAndNight, finish, lampPool, outdoors, type Outdoors } from './outdoors.ts'

export type Scenery = Outdoors & {
  root: Group
  walls: Batch                 // buildings that cast no shadow
  room: Batch                  // covered rooms: painted light, the sun does not reach them
}

export function startScenery(name: string, options: PlaceOptions): Scenery {
  const root = new Group()
  root.name = name
  return { ...outdoors(root, options), root, walls: new Batch(), room: new Batch() }
}

export function finishScenery(scenery: Scenery): void {
  const { kit, hour, walls, room } = scenery
  finish(scenery, { wash: 0.3 })
  kit.mesh(walls, dayAndNight(hour, 0.3), { name: 'walls', receive: true })
  kit.mesh(room, new MeshBasicMaterial({ vertexColors: true, color: hour.interior, side: DoubleSide }), { name: 'rooms' })
}

/** Warm light on the ground under a lamp, after dark. */
export function addPool({ glow, hour }: Scenery, at: Vec2, reach: number, strength = 0.4): void {
  if (hour.lamps > 0) lampPool(glow, at, reach, strength * hour.lamps)
}
