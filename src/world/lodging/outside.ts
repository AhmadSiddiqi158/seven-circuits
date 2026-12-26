// The flat roof the room stands on, and the town of Makkah round it.
import { CylinderGeometry, MeshLambertMaterial, PlaneGeometry } from 'three'
import { COLOURS } from '../haram/parts.ts'
import { addCity, addMinaret } from '../shared/city.ts'
import { Batch, placed } from '../shared/kit.ts'
import { addHills } from '../shared/land.ts'
import { block, roundedOutline } from '../shared/shapes.ts'
import type { Room } from './index.ts'
import { ROOM } from './map.ts'

/** Edges of the roof, and how far down the streets are. */
const ROOF = { minX: -17, maxX: 17, minZ: -13, maxZ: 19 }, STREET = -15

export function addRoof({ walls, o: { ground, shade } }: Room): void {
  const { minX, maxX, minZ, maxZ } = ROOF, { halfX, halfZ } = ROOM
  // Paving all round the room, laid as four strips so it never lies under the floor.
  const lay = (x0: number, x1: number, z0: number, z1: number, y: number, colour: string) => ground.add(new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), colour, { at: { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2 } })
  const strips = [[minX, maxX, minZ, -halfZ], [minX, maxX, halfZ, maxZ], [minX, -halfX, -halfZ, halfZ], [halfX, maxX, -halfZ, halfZ]] as const
  for (const s of strips) lay(...s, -0.02, '#d9c6a6')
  for (let x = minX + 2; x < maxX; x += 2) for (const [z0, z1] of Math.abs(x) < halfX ? [[minZ, -halfZ], [halfZ, maxZ]] as const : [[minZ, maxZ]] as const) lay(x - 0.03, x + 0.03, z0, z1, -0.012, '#c2ab86')
  for (let z = minZ + 2; z < maxZ; z += 2) for (const [x0, x1] of Math.abs(z) < halfZ ? [[minX, -halfX], [halfX, maxX]] as const : [[minX, maxX]] as const) lay(x0, x1, z - 0.03, z + 0.03, -0.012, '#c2ab86')

  // A low wall round the edge, seen only from the inner side.
  for (const [x, z, turn, width] of [[0, minZ, 0, maxX - minX], [0, maxZ, Math.PI, maxX - minX], [minX, 3, Math.PI / 2, maxZ - minZ], [maxX, 3, -Math.PI / 2, maxZ - minZ]] as const) {
    const at = placed({ x, z, turn }), behind = (n: { z: number; y: number }) => n.z < -0.5
    walls.add(block(width, 1, 0.3), '#e6d7bd', { at: at.clone().multiply(placed({ z: -0.15 })), skip: behind, tone: (p) => 0.86 + 0.14 * p.y })
    walls.add(block(width, 0.12, 0.44), COLOURS.marbleTrim, { at: at.clone().multiply(placed({ y: 1, z: -0.15 })), skip: behind })
    const count = Math.floor(width / 2)
    for (let i = 0; i < count; i++) walls.add(new PlaneGeometry(0.5, 0.5).rotateZ(Math.PI / 4), i % 2 ? '#cfa184' : '#8fb3ab', { at: at.clone().multiply(placed({ x: (i + 0.5) * (width / count) - width / 2, y: 0.52, z: 0.012 })) })
  }
  // Clay pots with small trees in the corners of the roof.
  for (const [x, z] of [[-14.8, -10.8], [14.8, -10.8], [-10, -11.2], [10, -11.2], [-14.8, 16.8], [14.8, 16.8], [-5, 17.2], [5, 17.2]] as const) {
    const at = placed({ x, z })
    walls.add(new CylinderGeometry(0.55, 0.4, 0.75, 10).translate(0, 0.375, 0), '#b8704a', { at, smooth: true })
    walls.add(new CylinderGeometry(0.6, 0.58, 0.12, 10).translate(0, 0.78, 0), '#c98459', { at })
    walls.add(new CylinderGeometry(0.06, 0.08, 1, 6).translate(0, 1.3, 0), '#86705a', { at })
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + x, r = i ? 0.42 : 0
      walls.add(new CylinderGeometry(0.2, 0.55, 0.62, 7).translate(0, 0.3, 0), i % 2 ? '#5f8c53' : '#6f9b5c', { at: at.clone().multiply(placed({ x: Math.cos(a) * r, y: 1.55 + (i ? 0.1 * (i % 3) : 0.45), z: Math.sin(a) * r, turn: a })) })
    }
    shade.fade(roundedOutline(0, 0, 0.42, 4, { x, z }), roundedOutline(0, 0, 1.1, 4, { x, z }), 0.4)
  }
}

export function addTown({ o: { kit, far, lamps, ground, hour, fine } }: Room): void {
  ground.add(new PlaneGeometry(640, 640).rotateX(-Math.PI / 2), '#bfa988', { at: { y: STREET } })
  const middle = { x: 0, z: 3 }
  addCity(far, lamps, { hour, seed: 33, count: fine ? 46 : 28, from: 40, to: 76, street: STREET, low: 11, high: 21, middle })
  addCity(far, lamps, { hour, seed: 71, count: fine ? 44 : 24, from: 88, to: 128, street: STREET, low: 16, high: 34, middle, open: ({ x, z }) => z < 0 && Math.abs(x) < 26 })
  // Minarets of the mosque in the distance, in the direction of the qiblah.
  const colours = { wall: COLOURS.marble, trim: COLOURS.marbleTrim, dome: COLOURS.dome, tip: COLOURS.gold }
  for (const [x, z] of [[-20, -104], [-9, -122], [10, -122], [22, -104]] as const) addMinaret(far, lamps, hour, 46, colours, fine ? 10 : 6, placed({ x, y: STREET, z }))
  far.add(block(56, 21, 10), '#ece5d8', { at: { x: 1, y: STREET, z: -112 }, tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 18) })
  const steps = fine ? 80 : 44
  // The hills start at the height of the streets.
  const hills = new Batch()
  addHills(hills, { radius: 150, height: 40, swing: 13, seed: 21, colour: '#a58f78', steps })
  addHills(hills, { radius: 205, height: 60, swing: 17, seed: 27, colour: '#b3a08d', steps })
  kit.mesh(hills.build().translate(0, STREET, 0), new MeshLambertMaterial({ vertexColors: true }), { name: 'hills' })
}
