// The floor, the low walls beside it, planters at both ends, and the two quiet places for dua.
import { CylinderGeometry, IcosahedronGeometry, PlaneGeometry, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { placed } from '../shared/kit.ts'
import { groundMaterial, surface } from '../shared/grounds.ts'
import { addGround as addLand, gritTexture, noise } from '../shared/land.ts'
import { groundShade } from '../shared/outdoors.ts'
import { addPalm } from '../shared/props.ts'
import type { Scenery } from '../shared/scenery.ts'
import { block, roundedOutline, within } from '../shared/shapes.ts'
import { marbleTexture, seeded } from '../shared/textures.ts'
import { map } from './map.ts'

const EDGE = map.bounds.maxX, END = map.bounds.maxZ, LONG = 360

export function addWalkway(scenery: Scenery): void {
  const { kit, hour, fine, ground, things, lamps, shade, walls } = scenery
  const patches = noise(8)
  addLand(kit, {
    hour, fine: false, across: 7, level: 40, roll: 0, glow: -0.16 * hour.lamps,
    map: gritTexture({ size: fine ? 1024 : 512, seed: 31, grains: 2600, stones: 90, largest: 7 }),
    colour: ({ x, z }, c) => c.set('#d3bf9e').multiplyScalar(0.95 + 0.07 * patches(x / 9, z / 9)),
  })
  // Smooth grey slabs, with a paler strip down each side.
  const slabs = kit.own(marbleTexture({ size: fine ? 1024 : 512, tiles: 4, joint: '#a9b1b6', inlay: '#8fa3ad', seed: 19 }))
  const floor: BufferGeometry[] = [surface(EDGE * 2 - 4, LONG, { x: 0, y: 0.01, z: 0 }, 6.4, '#ccd3d8')]
  for (const side of [-1, 1]) floor.push(surface(2, LONG, { x: side * (EDGE - 1), y: 0.01, z: 0 }, 6.4, '#e6e8e8'))
  kit.mesh(mergeGeometries(floor), groundMaterial(slabs, hour, 1, 0.2), { name: 'paving', receive: true })
  for (const f of floor) f.dispose()
  for (const side of [-1, 1]) ground.add(new PlaneGeometry(0.14, LONG).rotateX(-Math.PI / 2).translate(side * (EDGE - 2), 0.016, 0), '#8fa3ad')

  // Low walls. After dark a strip of light runs under the top.
  const parts: [number, number][] = []                               // middle and length: long ones where nobody comes close
  for (let z = -LONG / 2; z < LONG / 2;) { const part = Math.abs(z + 2.5) < 72 ? 5 : 15; parts.push([z + part / 2, part]); z += part }
  for (const side of [-1, 1]) {
    for (const [z, part] of parts) {
      const at = placed({ x: side * (EDGE + 0.2), z, turn: (-side * Math.PI) / 2 })
      const back = (n: { y: number }) => n.y < -0.6
      walls.add(block(part, 0.94, 0.36), '#dfe2e2', { at, tone: (p) => 0.86 + 0.14 * (p.y / 0.94), skip: back })
      walls.add(block(part - 0.5, 0.5, 0.05), '#c3cace', { at: within(at, { y: 0.2, z: 0.18 }), skip: back })
      walls.add(block(part - 0.03, 0.12, 0.5), '#f4f4f1', { at: within(at, { y: 0.94 }) })
      lamps.add(block(part - 0.5, 0.05, 0.03), hour.lamps ? '#ffffff' : '#d9dcdb', { at: within(at, { y: 0.8, z: 0.19 }) })
    }
    const line = (x: number) => [{ x, z: -LONG / 2 }, { x, z: LONG / 2 }]
    shade.fade(line(side * EDGE), line(side * (EDGE - 1.2)), 0.3, undefined, false)
    if (hour.lamps) scenery.glow.fade(line(side * EDGE), line(side * (EDGE - 3)), 0.2 * hour.lamps, [1, 0.62, 0.28], false)
  }

  // Planters close both ends. The gaps are too narrow to walk through.
  const random = seeded(9), leaves = ['#5f8c53', '#4f7a4a', '#719a5c']
  for (const end of [-1, 1]) for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 3.28, z = end * (END + 0.62), at = placed({ x, z })
    things.add(block(2.8, 0.62, 1.1), '#e3e4e1', { at, tone: (p) => 0.86 + 0.2 * p.y })
    things.add(block(2.92, 0.1, 1.22), '#f3f2ee', { at: within(at, { y: 0.62 }) })
    things.add(block(2.6, 0.04, 0.9), '#6f5a45', { at: within(at, { y: 0.7 }) })
    for (let b = 0; b < 5; b++) {
      const r = 0.34 + random() * 0.14
      walls.add(new IcosahedronGeometry(r, 1), leaves[Math.floor(random() * 3)]!, {
        at: within(at, { x: (b - 2) * 0.52, y: 0.86 + random() * 0.1, z: (random() - 0.5) * 0.24, turn: random() * 6 }), tone: (p) => 0.82 + 0.4 * (p.y + r), skip: (n) => n.y < -0.35,
      })
    }
    shade.fade(roundedOutline(1.4, 0.55, 0.01, 3, { x, z }), roundedOutline(1.4, 0.55, 0.8, 3, { x, z }), 0.34)
  }
  // A service road on each side.
  for (const side of [-1, 1]) {
    const lay = (w: number, d: number, x: number, z: number, y: number, colour: string) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(side * x, y, z), colour)
    lay(6.4, LONG, 20, 0, 0.004, '#8f8d89')
    for (let z = -150; z <= 150; z += 7) lay(0.16, 2.8, 20, z, 0.012, '#e9e4d6')
  }
  // Palms outside, where the camera does not go.
  for (const side of [-1, 1]) for (const z of fine ? [62, 30, 6, -24, -46, -76] : [30, -24, -76]) {
    const spot = { x: side * 25.5, z: z + side * 3 }
    addPalm(walls, spot, 7.4 + (Math.abs(z) % 3) * 0.5, z)
    groundShade(shade, spot, 0.2, 1.4, 0.3)
  }
}

/** A calm carpet of stone beside the way, with an arrow that shows the qiblah. */
export function addDuaPlaces({ ground }: Scenery): void {
  for (const zone of [map.zones.smallDua!, map.zones.middleDua!]) {
    const at = placed({ x: zone.x, z: zone.z })
    const lay = (w: number, d: number, y: number, colour: string, z = 0, x = 0) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), colour, { at })
    lay(5.6, 5.6, 0.014, '#f3f2ee')
    lay(5.4, 5.4, 0.02, '#4f8574')
    lay(4.9, 4.9, 0.026, '#d8ae3c')
    lay(4.78, 4.78, 0.032, '#dfe9e2')
    // A border of small diamonds, as on a woven mat.
    for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
      const along = (i - 4) * 0.62
      for (const [x, z] of [[along, side * 2.57], [side * 2.57, along]] as const) {
        ground.add(new PlaneGeometry(0.13, 0.13).rotateX(-Math.PI / 2).rotateY(Math.PI / 4), '#f3f2ee', { at: within(at, { x, y: 0.027, z }) })
      }
    }
    // The arrow: a shaft and a head, pointing towards -z.
    lay(0.26, 1, 0.038, '#1e6b52', -1.05)
    ground.add(new CylinderGeometry(0.62, 0.62, 0.001, 3, 1).rotateY(Math.PI).translate(0, 0.04, -1.75), '#1e6b52', { at })
    // Smaller ones at both sides stay in view when someone stands in the middle.
    for (const side of [-1, 1]) {
      lay(0.14, 0.62, 0.038, '#1e6b52', -1.3, side * 1.6)
      ground.add(new CylinderGeometry(0.34, 0.34, 0.001, 3, 1).rotateY(Math.PI).translate(side * 1.6, 0.04, -1.72), '#1e6b52', { at })
    }
  }
}
