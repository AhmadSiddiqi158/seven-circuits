// A thrown pebble: a small arc that drops into the basin, not onto the pillar. No impact effect, on purpose.
import { DodecahedronGeometry, Mesh, MeshLambertMaterial, type Object3D } from 'three'
import type { Vec2 } from './types.ts'

const FLIGHT = 0.55
const WALL = 0.6, INTO = 1.1                                         // half a wall's thickness; from its middle to the gravel in front of it
const GRAVEL = 0.3

/** The spot in the basin that is nearest to the thrower. */
export function basinSpot(pillar: Vec2 & { length: number }, from: Vec2): Vec2 {
  const reach = pillar.length / 2 - WALL
  const near = { x: pillar.x, z: Math.min(pillar.z + reach, Math.max(pillar.z - reach, from.z)) }
  const far = Math.hypot(from.x - near.x, from.z - near.z) || 1
  return { x: near.x + ((from.x - near.x) / far) * INTO, z: near.z + ((from.z - near.z) / far) * INTO }
}
/** Height at `t` (0 to 1). A longer throw goes higher, so that it always clears the rim. */
export const pebbleHeight = (t: number, distance: number): number =>
  1.5 + (GRAVEL - 1.5) * t + Math.sin(t * Math.PI) * (0.9 + distance * 0.17)

export function createPebbles(parent: Object3D) {
  const geometry = new DodecahedronGeometry(0.06)
  const material = new MeshLambertMaterial({ color: 0x8c8378 })
  type Flight = { mesh: Mesh; from: Vec2; to: Vec2; far: number; t: number; done(): void }
  const flying = new Set<Flight>()
  const end = (f: Flight): void => { parent.remove(f.mesh); flying.delete(f); f.done() }
  return {
    throw(from: Vec2, pillar: Vec2 & { length: number }): Promise<void> {
      const to = basinSpot(pillar, from), far = Math.hypot(to.x - from.x, to.z - from.z)
      return new Promise((done) => {
        const mesh = new Mesh(geometry, material)
        parent.add(mesh)
        flying.add({ mesh, from, to, far, t: 0, done })
      })
    },
    update(dt: number): void {
      for (const f of flying) {
        f.t += dt / FLIGHT
        if (f.t >= 1) { end(f); continue }
        const { t } = f
        f.mesh.position.set(f.from.x + (f.to.x - f.from.x) * t, pebbleHeight(t, f.far), f.from.z + (f.to.z - f.from.z) * t)
      }
    },
    clear(): void { for (const f of [...flying]) end(f) },
    dispose(): void { this.clear(); geometry.dispose(); material.dispose() },
  }
}
