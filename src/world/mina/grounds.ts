// Sand, paving, the road round the camp, and what stands along it.
import { CylinderGeometry, PlaneGeometry, RingGeometry, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { addBus } from '../shared/camp.ts'
import { placed } from '../shared/kit.ts'
import { addGround as addLand, gritTexture, noise } from '../shared/land.ts'
import { groundMaterial, paverTexture, surface } from '../shared/grounds.ts'
import { groundShade } from '../shared/outdoors.ts'
import { addLampPost, addPalm } from '../shared/props.ts'
import { addPool, type Scenery } from '../shared/scenery.ts'
import { block, within } from '../shared/shapes.ts'
import { FAMILIES, LAMPS, map } from './map.ts'

export function addGround(scenery: Scenery): void {
  const { kit, hour, fine, ground, shade } = scenery
  const patches = noise(8)
  addLand(kit, {
    hour, fine: false, across: 7, level: 50, roll: 0, glow: -0.16 * hour.lamps,
    map: gritTexture({ size: fine ? 1024 : 512, seed: 31, grains: 2600, stones: 90, largest: 7 }),
    colour: ({ x, z }, c) => c.set('#d8c4a2').multiplyScalar(0.95 + 0.07 * patches(x / 9, z / 9)),
  })

  // Paving: the open place, a way to the family's tent and one out to the road.
  const map0 = kit.own(paverTexture(fine ? 1024 : 512, 6, '#c9bda9'))
  const lay = (w: number, d: number, x: number, z: number, y = 0.006) => surface(w, d, { x, y, z }, 4.8, '#e9dfce')
  const parts: BufferGeometry[] = [lay(39, 11.6, 0, 17), lay(4.6, 8.2, 0, 7.2), lay(6, 4.4, 0, 25)]
  kit.mesh(mergeGeometries(parts), groundMaterial(map0, hour, 1), { name: 'paving', receive: true })
  for (const p of parts) p.dispose()
  const edge = (w: number, d: number, x: number, z: number) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.014, z), '#b79f7c')
  for (const side of [-1, 1]) {
    edge(17.3, 0.22, side * 10.95, 11.2); edge(16.6, 0.22, side * 11.3, 22.8)
    edge(0.22, 11.8, side * 19.5, 17)
    edge(0.22, 8, side * 2.3, 7.2); edge(0.22, 4.4, side * 3, 25)
  }

  // A round palm mat for each family that waits for food.
  for (const f of FAMILIES) {
    for (const [r0, r1, colour] of [[0, 0.3, '#a8483c'], [0.3, 0.5, '#e3c48d'], [0.5, 0.62, '#2f6f5c'], [0.62, 0.82, '#e3c48d'], [0.82, 1.02, '#a8483c']] as const) {
      ground.add(new RingGeometry(r0, r1, 28, 1).rotateX(-Math.PI / 2), colour, { at: { ...f, y: 0.03 } })
    }
    groundShade(shade, f, 1, 1.35, 0.22)
  }
  for (const l of LAMPS) {
    addLampPost(scenery.metal, scenery.lamps, l, 6.2, { post: '#5f6c66', glass: '#ffffff' })
    groundShade(shade, l, 0.24, 0.8)
    addPool(scenery, l, 8.5, 0.26)
  }
}

export function addSurroundings(scenery: Scenery): void {
  const { ground, things, walls, metal, lamps, fine } = scenery
  const { minX, maxX, minZ, maxZ } = map.bounds
  // The fence is what ends the map: concrete feet with a rail, all the way round.
  const run = (from: number, to: number, put: (t: number) => { x: number; z: number }, turn: number) => {
    const length = to - from, count = Math.round(length / 2.3), step = length / count
    for (let i = 0; i < count; i++) {
      const at = placed({ ...put(from + (i + 0.5) * step), turn })
      things.add(block(step - 0.08, 0.26, 0.42), '#cbc3b4', { at })
      things.add(block(step - 0.08, 0.52, 0.2), i % 2 ? '#f2efe8' : '#3b8267', { at: within(at, { y: 0.26 }) })
      things.add(block(step - 0.02, 0.07, 0.28), '#dcd5c8', { at: within(at, { y: 0.78 }) })
    }
  }
  run(minX, maxX, (x) => ({ x, z: maxZ + 0.22 }), 0)
  run(minX, maxX, (x) => ({ x, z: minZ - 0.22 }), 0)
  run(minZ, maxZ, (z) => ({ x: minX - 0.22, z }), Math.PI / 2)
  run(minZ, maxZ, (z) => ({ x: maxX + 0.22, z }), Math.PI / 2)

  // The road on three sides, wide enough for the camera to stay clear of the tents beyond it.
  const road = (w: number, d: number, x: number, z: number, y: number, colour: string) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), colour)
  const grey = '#8f8d89', line = '#e9e4d6'
  road(76, 9, 0, 35.5, 0.004, grey)
  for (const side of [-1, 1]) {
    road(8, 320, side * 29.6, -40, 0.004, grey)
    for (let z = -150; z < 116; z += 6) if (Math.abs(z - 35) > 6) road(0.16, 2.6, side * 29.6, z, 0.012, line)
  }
  for (let x = -21; x <= 21; x += 6) road(2.6, 0.16, x, 35.5, 0.012, line)

  addBus(scenery, { x: -12, z: 42.6 }, 0, { body: '#f5f5f1', band: '#2c7a5b' })
  addBus(scenery, { x: 4.5, z: 42.6 }, 0, { body: '#f5f5f1', band: '#c98a3c' })
  for (const [x, z] of [[-35, 24], [35, 24], [-35, -4], [35, -4], [20, 43.5], [-24, 43.5]] as const) {
    addPalm(walls, { x, z }, 7 + (Math.abs(x + z) % 3) * 0.5, x + z)
    ground.add(new RingGeometry(0, 0.9, 12).rotateX(-Math.PI / 2), '#a58a64', { at: { x, y: 0.02, z } })
  }
  // Street lamps on tall arms along the road.
  for (const side of [-1, 1]) for (const z of fine ? [-52, -24, 4, 32] : [-24, 32]) {
    const at = placed({ x: side * 34.4, z, turn: side > 0 ? Math.PI : 0 })
    metal.add(new CylinderGeometry(0.09, 0.14, 9, 6, 1, true).translate(0, 4.5, 0), '#8b9490', { at })
    metal.add(block(2.6, 0.1, 0.12), '#8b9490', { at: within(at, { x: 1.2, y: 8.95 }) })
    metal.add(block(0.9, 0.12, 0.34), '#6d7571', { at: within(at, { x: 2.4, y: 8.9 }) })
    lamps.add(block(0.8, 0.05, 0.28), '#ffffff', { at: within(at, { x: 2.4, y: 8.85 }) })
    addPool(scenery, { x: side * 31.6, z }, 9, 0.34)
  }
}
