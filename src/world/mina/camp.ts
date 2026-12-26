// The closed tents round the open place, and the family's own tent with its flag, mats and cooler.
import {
  BufferAttribute, CylinderGeometry, DoubleSide, Mesh, MeshLambertMaterial, PlaneGeometry, SphereGeometry, type BufferGeometry,
} from 'three'
import type { Vec2 } from '../../types.ts'
import { addMat } from '../shared/camp.ts'
import { Batch, placed } from '../shared/kit.ts'
import { addCarpet, addLantern } from '../shared/props.ts'
import { addPool, type Scenery } from '../shared/scenery.ts'
import { block, roundedOutline, within } from '../shared/shapes.ts'
import { CLOTH, addClosedTent, addRoof, addRoofInside, clothWall, tentCloth, varyTents } from '../shared/tents.ts'
import { COOLER, TENTS, map } from './map.ts'

const POLE = '#a98d66'
const LANTERN = { frame: '#5b5346', glass: '#ffffff' }

export function addNeighbours(scenery: Scenery): void {
  const { kit, hour, fine, metal, lamps, shade } = scenery
  const tent = new Batch()
  addClosedTent(tent, fine, hour.lamps)
  varyTents(kit.instances(tent, tentCloth(hour), TENTS.map((t) => placed({ ...t })), { name: 'tents', cast: true, receive: true }), hour, 3)
  for (const t of TENTS) {
    // A lantern beside each door, under the edge of the roof.
    addLantern(metal, lamps, 0.26, LANTERN, placed({ x: t.x + 1.05, y: 1.72, z: t.z + 2.2 }), 5)
    shade.fade(roundedOutline(2.1, 2.1, 0.01, 2, t), roundedOutline(2.1, 2.1, 0.9, 2, t), 0.4)
    addPool(scenery, { x: t.x + 0.6, z: t.z + 3 }, 2.6, 0.34)
  }
}

/** Open towards +z. Its roof and walls turn clear while the pilgrim is inside, so the camera always sees in. */
export function addFamilyTent(scenery: Scenery, still: boolean): { update(dt: number, player: Vec2): void } {
  const { kit, hour, things, ground, metal, lamps, cloth, shade } = scenery
  const shell = new Batch(), wall = 2.2                 // the outer face of the walls in map.ts
  addRoof(shell, CLOTH.green, true, hour.lamps)
  for (const [turn, x, z] of [[Math.PI, 0, -wall], [Math.PI / 2, wall, 0], [-Math.PI / 2, -wall, 0]] as const) {
    shell.add(clothWall(4.4, 2.1, 4, 0.05), CLOTH.white, { at: { x, z, turn }, tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 0.8) })
  }
  const outside = tentCloth(hour)
  outside.transparent = true
  const roof = kit.mesh(shell, outside, { name: 'family-tent', cast: true, receive: true })!
  roof.renderOrder = 4

  const inner = new Batch()
  addRoofInside(inner)
  for (const [turn, x, z] of [[0, 0, -2], [-Math.PI / 2, 2, 0], [Math.PI / 2, -2, 0]] as const) {
    inner.add(clothWall(4, 2.12, 4, 0.05), '#efe6d5', { at: { x, z, turn }, tone: (p) => 0.8 + 0.2 * Math.min(1, p.y / 1.4) })
    inner.add(new PlaneGeometry(4, 0.16).translate(0, 1.46, 0.02), CLOTH.green, { at: { x, z, turn } })
    inner.add(new PlaneGeometry(4, 0.05).translate(0, 1.3, 0.02), '#c98a4b', { at: { x, z, turn } })
  }
  kit.mesh(inner, tentCloth(hour, true), { name: 'family-tent-inside', receive: true })

  for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) {
    things.add(new CylinderGeometry(0.06, 0.07, 2.2, 7).translate(0, 1.1, 0), POLE, { at: { x, z } })
  }
  // The front curtains, tied back to the poles.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const top = 0.72 - i * 0.2, x = side * (2.06 - top / 2)
      cloth.add(new CylinderGeometry(0.1, 0.04, 1.02, 5, 1, true).scale(top * 3, 1, 0.8), i % 2 ? CLOTH.fold : CLOTH.white, { at: { x, y: 1.6, z: 2.12 - i * 0.03, roll: side * -0.16 } })
    }
    cloth.add(new CylinderGeometry(0.06, 0.13, 1, 6, 1, true).translate(0, 0.55, 0), CLOTH.white, { at: { x: side * 2, z: 2.1 } })
    things.add(new CylinderGeometry(0.1, 0.1, 0.09, 7), CLOTH.green, { at: { x: side * 2, y: 1.08, z: 2.1 } })
  }

  // Inside: a rug, three sleeping mats and a few belongings along the walls.
  const lay = (w: number, d: number, y: number, colour: string) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y, 0), colour)
  lay(3.96, 4.1, 0.012, '#b98d58')
  lay(3.7, 3.84, 0.022, '#8f4a45')
  for (const z of [-1.7, 1.7]) for (const dz of [-0.07, 0.07]) ground.add(new PlaneGeometry(3.7, 0.05).rotateX(-Math.PI / 2).translate(0, 0.032, z + dz), '#e0bd85')
  // The pilgrim lies on the middle one, on the right side and facing the qiblah, so the pillows are on the right.
  const mats = [[-1.35, '#4f7f86', '#d99a4e'], [-0.25, '#54795b', '#b8574b'], [0.85, '#7c5a80', '#5f8f79']] as const
  for (const [z, mat, blanket] of mats) addMat(ground, things, placed({ x: 0, y: 0.02, z, turn: Math.PI }), { mat, edge: '#d8c7a3', blanket })
  // Backpacks and a tea flask against the wall, where nobody walks.
  for (const [z, colour] of [[1.55, '#4c6b8a'], [1.12, '#8a5a4a']] as const) {
    const bag = placed({ x: 1.8, y: 0.02, z, turn: -Math.PI / 2 + 0.1 })
    things.add(block(0.36, 0.44, 0.2), colour, { at: bag, tone: (p) => 0.78 + 0.6 * p.y })
    things.add(block(0.28, 0.2, 0.08), colour, { at: within(bag, { y: 0.05, z: 0.13 }) })
    things.add(new SphereGeometry(0.18, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 0.56), colour, { at: within(bag, { y: 0.44 }) })
  }
  things.add(new CylinderGeometry(0.07, 0.09, 0.27, 8).translate(0, 0.135, 0), '#c0563f', { at: { x: 1.82, y: 0.02, z: 0.72 } })
  things.add(new CylinderGeometry(0.045, 0.06, 0.07, 8).translate(0, 0.3, 0), '#f1e6d0', { at: { x: 1.82, y: 0.02, z: 0.72 } })

  // The cooler: a blue box with a white lid and a handle.
  const cool = placed({ x: COOLER.x, z: COOLER.z }), w = COOLER.width, d = COOLER.depth
  things.add(block(w, 0.4, d), '#2f78a8', { at: cool, tone: (p) => 0.8 + 0.5 * p.y })
  things.add(block(w + 0.03, 0.05, d + 0.03), '#dfe8ec', { at: within(cool, { y: 0.4 }) })
  things.add(block(w - 0.02, 0.09, d - 0.02), '#f7fafb', { at: within(cool, { y: 0.45 }) })
  things.add(block(0.05, 0.05, d * 0.5), '#dfe8ec', { at: within(cool, { x: w / 2 + 0.02, y: 0.3 }) })
  for (const z of [-0.16, 0.06]) {
    metal.add(new CylinderGeometry(0.045, 0.05, 0.2, 7).translate(0, 0.1, 0), '#bfe0ea', { at: within(cool, { x: -0.05, y: 0.54, z }) })
    metal.add(new CylinderGeometry(0.025, 0.025, 0.04, 6), '#2f78a8', { at: within(cool, { x: -0.05, y: 0.76, z }) })
  }

  for (const [x, z] of [[-1.82, 1.95], [1.82, 1.95], [-1.75, -1.75], [1.75, -1.75]] as const) addLantern(metal, lamps, 0.3, LANTERN, placed({ x, y: 1.72, z }), 6)
  addPool(scenery, { x: 0, z: 0.6 }, 5.2, 0.55)
  shade.fade(roundedOutline(2.1, 2.1, 0.01, 3), roundedOutline(2.1, 2.1, 0.9, 3), 0.34)

  // The prayer carpet in front, its rows facing the qiblah.
  const { prayer } = map.zones
  addCarpet(ground, 5, 2, { field: '#2f6f5c', line: '#e0c48c' }, placed({ x: prayer!.x, y: 0.03, z: prayer!.z }))

  const flag = addFlag(scenery, { x: 2.1, z: 2.1 }, still)
  let clear = 0
  return {
    update(dt, player) {
      const inside = Math.abs(player.x) < 2.2 && Math.abs(player.z) < 2.35
      clear = still ? Number(inside) : Math.min(1, Math.max(0, clear + (inside ? dt : -dt) / 0.35))
      outside.opacity = 1 - clear
      outside.depthWrite = clear < 0.5
      flag(dt)
    },
  }
}

/** A plain green flag, high enough to be found from anywhere in the camp. */
function addFlag({ kit, hour, things }: Scenery, at: Vec2, still: boolean): (dt: number) => void {
  const top = 6.3, width = 1.7, high = 1.05
  things.add(new CylinderGeometry(0.035, 0.055, top, 7).translate(0, top / 2, 0), '#d8d3c6', { at: { ...at } })
  things.add(new SphereGeometry(0.09, 8, 6), '#e2b440', { at: { ...at, y: top + 0.05 } })
  const shape: BufferGeometry = new PlaneGeometry(width, high, 10, 3).translate(width / 2, 0, 0)
  const material = new MeshLambertMaterial({ color: '#23805a', side: DoubleSide, emissive: '#23805a', emissiveIntensity: 0.25 + 0.35 * hour.lamps })
  const mesh = new Mesh(kit.own(shape), kit.own(material))
  mesh.name = 'flag'
  mesh.position.set(at.x + 0.05, top - high / 2 - 0.05, at.z)
  mesh.castShadow = kit.shadows
  kit.root.add(mesh)
  const p = shape.getAttribute('position') as BufferAttribute, rest = Float32Array.from(p.array)
  let t = 0
  const wave = () => {
    for (let i = 0; i < p.count; i++) {
      const x = rest[i * 3]!, y = rest[i * 3 + 1]!, free = Math.max(0, x / width)
      p.setXYZ(i, x * (1 - 0.05 * free), y - 0.12 * free * free, 0.22 * Math.sqrt(free) * Math.sin(t * 3.4 - x * 3.6 + y * 0.6))
    }
    p.needsUpdate = true
    shape.computeVertexNormals()
  }
  wave()
  return (dt) => { if (!still) { t += dt; wave() } }
}
