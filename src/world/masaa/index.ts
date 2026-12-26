// The gallery between Safa and Marwah, with the hair room at its end.
import { Color, Group, MeshBasicMaterial, type Object3D } from 'three'
import type { Place, PlaceModule, PlaceOptions } from '../../types.ts'
import { buildingStone } from '../haram/parts.ts'
import { cutOut } from '../shared/cut-out.ts'
import { Batch } from '../shared/kit.ts'
import { dayAndNight, finish, outdoors, type Outdoors } from '../shared/outdoors.ts'
import { signSheet } from '../shared/textures.ts'
import { addGreenLights, addOutside, addPosts, addWalls } from './gallery.ts'
import { addHairRoom } from './hair.ts'
import { addFloor, addHill } from './hills.ts'
import { END, HALF, HILL, POSTS, heightAt } from './layout.ts'
import { map } from './map.ts'

const OPEN_GROUND = new Set(['floor', 'hair-room-floor', 'mats-and-road', 'contact-shade', 'lamp-light', 'fallen-light', 'hills-and-camps'])

export type Gallery = {
  o: Outdoors
  walls: Batch                 // stone that casts no shadow: its shade is painted on the floor
  room: Batch                  // niches, which the sun does not reach
  sides: Record<'left' | 'right' | 'safa' | 'marwah', Side>
}
/** One wall of the gallery. It is taken away while the camera stands behind it. */
export class Side {
  readonly stone = new Batch()
  readonly rocks = new Batch()
  /** The rocks and their rail go sooner: the camera stands over them when the pilgrim turns round on the hill. */
  readonly heap = new Group()
  readonly root = new Group()
  hold(mesh: Object3D | null): void { if (mesh) this.root.add(mesh) }
}

/** Covered rooms take the colour of their lamps, less strongly here because their paint is warm already. */
export const lampLit = (interior: string): Color => new Color(interior).lerp(new Color('#fff6ea'), 0.6)

function create(options: PlaceOptions): Place {
  const root = new Group()
  root.name = 'masaa'
  const o = outdoors(root, options), { kit, hour } = o
  const g: Gallery = { o, walls: new Batch(), room: new Batch(), sides: { left: new Side(), right: new Side(), safa: new Side(), marwah: new Side() } }
  const { left, right, safa, marwah } = g.sides
  addFloor(g)
  addWalls(g)
  addPosts(g)
  addGreenLights(g)
  addHill(g, 1, '#a38c74')
  addHill(g, -1, '#938a7f')
  addHairRoom(g)
  addOutside(g)
  addSigns(g)
  kit.mesh(g.walls, buildingStone(hour, 0.35), { name: 'walls' })
  kit.mesh(g.room, new MeshBasicMaterial({ vertexColors: true, color: lampLit(hour.interior) }), { name: 'niches-and-halls' })
  for (const side of [left, right, safa, marwah]) {
    side.hold(kit.mesh(side.stone, buildingStone(hour, 0.35), { name: 'wall' }))
    const rocks = kit.mesh(side.rocks, dayAndNight(hour, 0.35), { name: 'rocks', cast: true, receive: true })
    if (rocks) side.heap.add(rocks)
    root.add(side.heap)
    root.add(side.root)
  }
  // Seen from behind, a wall would hide the pilgrim. The camera needs no colliders then: it looks in from outside.
  const floor = root.getObjectByName('floor')!
  floor.frustumCulled = false
  floor.onBeforeRender = (_renderer, _scene, { position: eye }) => {
    left.root.visible = eye.x > -HALF
    right.root.visible = eye.x < HALF
    safa.root.visible = eye.z < END
    marwah.root.visible = eye.z > -END
    safa.heap.visible = eye.z < HILL.rocks
    marwah.heap.visible = eye.z > -HILL.rocks
  }
  finish(o, { wash: 0.35 })
  const open = cutOut(root, (name) => !OPEN_GROUND.has(name))
  return { map, root, tall: [], heightAt, update(_dt, at) { open(at, heightAt(at)) }, dispose: () => kit.dispose() }
}

function addSigns({ o: { kit, things } }: Gallery): void {
  const board = { ink: '#f7fbf9', board: '#1e5a4a', edge: '#d8ae3c' }
  const sheet = signSheet([{ text: 'Safa', ...board }, { text: 'Marwah', ...board }, { text: 'Hair room', ...board }, { text: 'To Safa', ...board }, { text: 'To Marwah', ...board }, { text: 'Kaaba', ink: '#3c4a4f' }])
  kit.own(sheet.texture)
  const signs = new Batch(true)
  signs.add(sheet.plane(0, 6.4), '#ffffff', { at: { y: 5.35, z: END - 0.1, turn: Math.PI } })
  signs.add(sheet.plane(1, 6.4), '#ffffff', { at: { y: 5.35, z: -END + 0.1 } })
  signs.add(sheet.plane(2, 3.2), '#ffffff', { at: { x: HALF + 0.16, y: 4.35, z: -26.3, turn: -Math.PI / 2 } })
  for (const z of POSTS) for (const [text, side] of [[3, -1], [4, 1]] as const) {
    signs.add(sheet.plane(text, 1.5), '#ffffff', { at: { y: 2.12, z: z + side * 0.3, turn: side > 0 ? 0 : Math.PI } })
    things.add(sheet.plane(text, 1.5), '#17443a', { at: { y: 2.12, z: z + side * 0.25, turn: side > 0 ? Math.PI : 0 } })
  }
  for (const side of [1, -1]) signs.add(sheet.plane(5, 2.6).rotateX(-Math.PI / 2), '#ffffff', { at: { x: -0.2, y: HILL.height + 0.03, z: side * 36.4, turn: Math.PI / 2 } })
  kit.mesh(signs, new MeshBasicMaterial({ map: sheet.texture, vertexColors: true, transparent: true, alphaTest: 0.05 }), { name: 'signs', order: 3 })
}

export const place: PlaceModule = { map, create }
