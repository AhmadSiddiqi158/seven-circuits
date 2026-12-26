// The white tents of Mina: a detailed one to stand beside, and a simple one repeated into the distance.
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, InstancedMesh, MeshLambertMaterial, PlaneGeometry, type Matrix4 } from 'three'
import { Batch, placed, type AddOptions } from './kit.ts'
import type { Hour } from './hours.ts'
import type { Scenery } from './scenery.ts'
import { block, within } from './shapes.ts'
import { seeded } from './textures.ts'

const PEAK = 3.62
export const CLOTH = { white: '#f7f9fa', fold: '#e9e8e4', trim: '#d9d3c6', door: '#e4ddcf', green: '#2c7a5b' }
/** From the eave to the top: distance from the middle, and height. The cloth hangs in a curve between its poles. */
const ROOF = [[2.24, 2.08], [1.5, 2.34], [0.86, 2.74], [0.36, 3.2], [0.1, PEAK]] as const

const shape = (points: number[]): BufferGeometry => new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
const SIDES = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2)

/** One side of the roof, seen from outside or from inside. */
function roofSide(inside: boolean): BufferGeometry {
  const points: number[] = []
  for (let i = 0; i + 1 < ROOF.length; i++) {
    const [r0, y0] = ROOF[i]!, [r1, y1] = ROOF[i + 1]!, sag = (r: number) => r * 0.965
    const corners = [[-r0, y0, r0], [0, y0, sag(r0)], [r0, y0, r0], [-r1, y1, r1], [0, y1, sag(r1)], [r1, y1, r1]]
    for (const [a, b, c] of [[0, 1, 4], [0, 4, 3], [1, 2, 5], [1, 5, 4]] as const) for (const n of inside ? [a, c, b] : [a, b, c]) points.push(...corners[n]!)
  }
  return shape(points)
}
/** A hanging wall whose folds go inwards, so it never sticks out of its place. */
export function clothWall(width: number, high: number, folds: number, depth = 0.07): BufferGeometry {
  const wall = new PlaneGeometry(width, high, folds * 2, 1).translate(0, high / 2, 0), p = wall.getAttribute('position')
  for (let i = 0; i < p.count; i++) if ((i % (folds * 2 + 1)) % 2) p.setZ(i, -depth)
  return wall
}
/** Pointed scallops along the edge of the roof. */
function valance(width: number, count: number): BufferGeometry {
  const points: number[] = [], step = width / count
  for (let i = 0; i < count; i++) {
    const l = i * step - width / 2, r = l + step, m = l + step / 2
    points.push(l, 0, 0, l, -0.15, 0, r, -0.15, 0, l, 0, 0, r, -0.15, 0, r, 0, 0, l, -0.15, 0, m, -0.29, 0, r, -0.15, 0)
  }
  return shape(points)
}

const dusty: AddOptions['tone'] = (p) => 0.84 + 0.16 * Math.min(1, p.y / 0.8)
/** By day the cloth is brighter towards the top, where it is stretched tight. */
const airy = (lit: number): AddOptions['tone'] => (p) => {
  const up = Math.min(1, Math.max(0, (p.y - 2) / 1.3))
  return (0.86 + 0.14 * up) * (1 - lit) + (0.9 + 0.1 * up) * lit
}

export function addRoof(batch: Batch, trim: string, fine: boolean, lit: number, at?: Matrix4): void {
  for (const turn of SIDES) {
    batch.add(roofSide(false), CLOTH.white, { at: within(at, { turn }), tone: airy(lit) })
    // A seam where two sides meet.
    for (let i = 0; fine && i + 1 < ROOF.length; i++) {
      const [r0, y0] = ROOF[i]!, [r1, y1] = ROOF[i + 1]!, w = 0.045
      batch.add(shape([-r0 - 0.01, y0 + 0.015, r0 - w, -r0 + w, y0 + 0.015, r0 + 0.01, -r1 + w, y1 + 0.015, r1 + 0.01, -r0 - 0.01, y0 + 0.015, r0 - w, -r1 + w, y1 + 0.015, r1 + 0.01, -r1 - 0.01, y1 + 0.015, r1 - w]),
        trim, { at: within(at, { turn }) })
    }
    batch.add(valance(4.48, fine ? 8 : 5), trim, { at: within(at, { x: Math.sin(turn) * 2.24, y: 2.1, z: Math.cos(turn) * 2.24, turn }) })
  }
  batch.add(new ConeGeometry(0.2, 0.24, 6, 1).translate(0, PEAK + 0.1, 0), trim, { at })
}
export function addRoofInside(batch: Batch, at?: Matrix4): void {
  for (const turn of SIDES) batch.add(roofSide(true), '#ece4d4', { at: within(at, { turn }), tone: (p) => 1.04 - 0.1 * (p.y - 2) })
}

/** A closed tent on 4.2 x 4.2 m, with its door towards +z. */
export function addClosedTent(batch: Batch, fine: boolean, lit: number): void {
  addRoof(batch, CLOTH.trim, fine, lit)
  for (const turn of SIDES) {
    batch.add(clothWall(4.2, 2.1, fine ? 4 : 2), CLOTH.white, { at: { x: Math.sin(turn) * 2.1, z: Math.cos(turn) * 2.1, turn }, tone: dusty })
    batch.add(new CylinderGeometry(0.055, 0.055, 2.1, 5, 1, true).translate(0, 1.05, 0), CLOTH.trim,
      { at: { x: Math.sin(turn + Math.PI / 4) * 2.93, z: Math.cos(turn + Math.PI / 4) * 2.93 } })
  }
  // The door: two overlapping curtains and a rolled edge between them.
  batch.add(clothWall(1.3, 1.86, 2, 0.03), CLOTH.door, { at: { z: 2.135 }, tone: dusty })
  batch.add(block(0.05, 1.86, 0.04), '#b9ad97', { at: { x: 0.06, z: 2.13 }, tone: dusty })
  for (const x of [-0.68, 0.68]) batch.add(block(0.06, 1.92, 0.05), CLOTH.trim, { at: { x, z: 2.12 } })
  batch.add(block(1.42, 0.06, 0.05), CLOTH.trim, { at: { y: 1.86, z: 2.12 } })
}

/** After dark the walls glow from the lamp inside, and the roofs stay pale under the night sky. */
export function tentCloth(hour: Hour, inside = false): MeshLambertMaterial {
  const night = hour.lamps ** 2
  const cloth = new MeshLambertMaterial({
    vertexColors: true, color: new Color('#ffffff').lerp(new Color('#8d95ae'), night),
    emissive: hour.lamps ? '#ffb260' : '#fff6ea', emissiveIntensity: 0.1 + night * 0.72,
  })
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.roofGlow = { value: inside ? 0.85 : 1 - 0.8 * night }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvUp = position.y;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform float roofGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	totalEmissiveRadiance *= vColor.rgb * mix(1.0, roofGlow, smoothstep(1.9, 2.7, vUp));`)
  }
  return cloth
}

/** Some tents have a brighter lamp than others. By day they are all alike, but for the dust. */
export function varyTents(mesh: InstancedMesh | null, hour: Hour, seed: number): void {
  if (!mesh) return
  const random = seeded(seed), colour = new Color()
  for (let i = 0; i < mesh.count; i++) {
    const r = random()
    mesh.setColorAt(i, colour.setScalar(hour.lamps ? 1.06 - r ** 2 * 0.6 * hour.lamps : 1 - r * 0.1))
  }
}

/** Rows of simple tents. `keep` says where one may stand. */
export function addTentCity({ kit, hour, fine }: Scenery, keep: (x: number, z: number) => boolean, area: { x: number; minZ: number; maxZ: number }): void {
  const tent = new Batch(), at: Matrix4[] = []
  for (const turn of SIDES) {
    const r = 2.25, y = 2.08, q = 1.05, m = 2.62
    const points = [-r, y, r, r, y, r, q, m, q, -r, y, r, q, m, q, -q, m, q, -q, m, q, q, m, q, 0, PEAK, 0]
    tent.add(shape(points), CLOTH.white, { at: { turn }, tone: airy(hour.lamps) })
    tent.add(new PlaneGeometry(4.2, 2.1).translate(0, 1.05, 2.1), CLOTH.fold, { at: { turn }, tone: dusty })
  }
  tent.add(new PlaneGeometry(1.2, 1.8).translate(0, 0.9, 2.13), '#cfc6b4', { tone: dusty })
  const step = 7, reach = fine ? 1 : 0.72
  for (let x = -Math.floor((area.x * reach) / step) * step; x <= area.x * reach; x += step) {
    for (let z = area.minZ * reach; z <= area.maxZ * reach; z += step) {
      const row = Math.round(z / step) * step
      // Every seventh line is a street.
      if (Math.abs(Math.round(x / step)) % 7 === 5 || !keep(x, row)) continue
      at.push(placed({ x, z: row }))
    }
  }
  varyTents(kit.instances(tent, tentCloth(hour), at, { name: 'tent-city' }), hour, 5)
}
