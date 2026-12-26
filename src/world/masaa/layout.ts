// Sizes and positions of the gallery between Safa (z = 35) and Marwah (z = -35), in metres. The map and the models both read it.
import type { Vec2 } from '../../types.ts'

/** Half the width between the walls, their thickness, and half the length. */
export const HALF = 7, WALL = 1.2, END = 44
export const HILL = { height: 1.2, foot: 28.6, top: 34.6, rocks: 39.5 }
/** Piers stand every 6 m, so that two of them carry the green lights. */
export const BAY = 6
export const GREEN = { from: 6, to: 18 }
export const POSTS = [-22, -8, 2] as const
export const HAIR = { minX: HALF + WALL, maxX: 13, minZ: -38.6, maxZ: -27.4, door: { from: -37.4, to: -28.6 } }
export const CHAIRS = [{ x: 11.6, z: -31 }, { x: 11.6, z: -37.2 }] as const
/** The folding screen: the women's side is behind it. */
export const SCREEN = { x: 11.2, z: -35.7, width: 3 }

const ease = (t: number): number => { const s = Math.min(1, Math.max(0, t)); return s * s * (3 - 2 * s) }
/** Ground height: a ramp up to each hill. The one at Marwah also slopes down to the hair room. */
export function heightAt({ x, z }: Vec2): number {
  const up = ease((Math.abs(z) - HILL.foot) / (HILL.top - HILL.foot))
  return HILL.height * up * (z < 0 ? 1 - ease((x - 2) / (HALF - 0.2 - 2)) : 1)
}
