// A simple room on a roof in Makkah. It has no ceiling, and a wall is not drawn while the camera is behind it.
import { Group, MeshLambertMaterial, PlaneGeometry, type Object3D } from 'three'
import type { Place, PlaceModule, PlaceOptions } from '../../types.ts'
import { buildingStone } from '../haram/parts.ts'
import { cutOut } from '../shared/cut-out.ts'
import { Batch } from '../shared/kit.ts'
import { finish, outdoors, type Outdoors } from '../shared/outdoors.ts'
import { marbleTexture } from '../shared/textures.ts'
import { addBasin, addBeds, addLamps, addPrayerCarpet, addWardrobe } from './furniture.ts'
import { ROOM, map } from './map.ts'
import { addRoof, addTown } from './outside.ts'
import { addWalls } from './walls.ts'

/** One wall and what hangs on it or stands against it. It is taken away while the camera is behind it. */
export type Side = Outdoors & { walls: Batch }
export type Room = { o: Outdoors; walls: Batch; back: Side; left: Side; right: Side }

const FURNITURE = new Set(['things', 'metal', 'cloth', 'lamps', 'wall', 'walls'])

function create(options: PlaceOptions): Place {
  const root = new Group()
  root.name = 'lodging'
  const o = outdoors(root, options), { kit, hour, fine } = o
  const side = (): Side => ({ ...outdoors(new Group(), options), walls: new Batch() })
  const r: Room = { o, walls: new Batch(), back: side(), left: side(), right: side() }, sides = [r.back, r.left, r.right]

  const across = 5.4, tiles = kit.own(marbleTexture({ size: fine ? 1024 : 512, tiles: 6, joint: '#c9ae8c', inlay: '#b8704a', seed: 23 }))
  const floor = new PlaneGeometry(ROOM.halfX * 2, ROOM.halfZ * 2).rotateX(-Math.PI / 2), p = floor.getAttribute('position'), uv = floor.getAttribute('uv')
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / across, -p.getZ(i) / across)
  kit.mesh(floor, new MeshLambertMaterial({ map: tiles, color: '#ead9bf', emissive: '#ffe9cc', emissiveMap: tiles, emissiveIntensity: hour.floorGlow }), { name: 'floor', receive: true })

  addWalls(r)
  addBasin(r)
  addWardrobe(r)
  addBeds(r)
  addPrayerCarpet(r)
  addLamps(r)
  addRoof(r)
  addTown(r)
  kit.mesh(r.walls, buildingStone(hour, 0.45), { name: 'walls' })
  finish(o, { wash: 0.5 })
  for (const s of sides) {
    s.kit.mesh(s.walls, buildingStone(hour, 0.45), { name: 'wall' })
    finish(s, { wash: 0.5 })
    root.add(s.kit.root)
  }
  const [back, left, right] = sides.map((s) => s.kit.root) as [Object3D, Object3D, Object3D], sheet = root.getObjectByName('floor')!
  sheet.frustumCulled = false
  sheet.onBeforeRender = (_renderer, _scene, { position: eye }) => {
    back.visible = eye.z > -ROOM.halfZ
    left.visible = eye.x > -ROOM.halfX
    right.visible = eye.x < ROOM.halfX
  }
  // Nothing is left that could block the camera. Furniture opens up.
  const open = cutOut(root, (name) => FURNITURE.has(name))
  return { map, root, tall: [], update(_dt, at) { open(at) }, dispose: () => { for (const s of [...sides, o]) s.kit.dispose() } }
}

export const place: PlaceModule = { map, create }
