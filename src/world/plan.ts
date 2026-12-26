// Small helpers for writing place maps. Plain data, no Three.js.
import type { Collider, Vec2, Zone } from '../types.ts'

export const TOWARDS_CAMERA = 0
export const AWAY = Math.PI
/** Each set is turned so that the qiblah is straight ahead, unless its map says otherwise. */
export const QIBLAH: Vec2 = { x: 0, z: -1000 }

export const zone = (x: number, z: number, r: number, label: string, face?: Vec2): Zone => ({ x, z, r, label, ...(face ? { face } : {}) })
export const box = (x: number, z: number, width: number, depth: number, angle = 0): Collider =>
  ({ shape: 'box', x, z, halfX: width / 2, halfZ: depth / 2, angle })
export const circle = (x: number, z: number, r: number): Collider => ({ shape: 'circle', x, z, r })
export const area = (width: number, depth: number) => ({ minX: -width / 2, maxX: width / 2, minZ: -depth / 2, maxZ: depth / 2 })
