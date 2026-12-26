// The brown hills on both sides of Mina, with the far ones closing the valley.
import { BufferAttribute, BufferGeometry } from 'three'
import type { Batch } from './kit.ts'

const FULL = Math.PI * 2
/** Rolling numbers from -1 to 1 that repeat after a full turn. */
const wave = (a: number, shift: number): number =>
  0.42 * Math.sin(a * 5 + shift) + 0.28 * Math.sin(a * 11 + shift * 2.3) + 0.2 * Math.sin(a * 23 + shift * 1.7) + 0.14 * Math.sin(a * 41 + shift * 3.1)

export function addValley(far: Batch, fine: boolean, half: { x: number; z: number }): void {
  const steps = fine ? 132 : 72
  const ridge = (grow: number, base: number, swing: number, deep: number, shift: number, colour: string) => {
    const rows = [[0, -0.02], [0.22, 0.3], [0.5, 0.62], [0.78, 0.86], [1, 1]] as const
    const point = (i: number, r: number): [number, number, number] => {
      const a = ((i % steps) / steps) * FULL, [out, up] = rows[r]!, side = Math.abs(Math.cos(a))
      const high = (base + swing * wave(a, shift)) * (0.72 + 0.28 * side)
      // Gullies run down the slope: every other point is set back, more in the middle than at the foot and the top.
      const gully = r > 0 && r < 4 ? 7 * Math.sin(i * 2.1 + shift + r * 0.7) + 4 * Math.sin(i * 0.9 + r * 2.2) : 0
      const reach = grow + out * deep + gully
      return [Math.cos(a) * (half.x + reach), high * up * (r && r < 4 ? 1 + 0.12 * Math.sin(i * 1.7 + r * 1.9) : 1), -Math.sin(a) * (half.z + reach)]
    }
    const position: number[] = []
    for (let i = 0; i < steps; i++) {
      for (let r = 0; r + 1 < rows.length; r++) {
        const a = point(i, r), b = point(i + 1, r), c = point(i + 1, r + 1), d = point(i, r + 1)
        if ((i + r) % 2) position.push(...a, ...c, ...b, ...a, ...d, ...c)
        else position.push(...a, ...d, ...b, ...b, ...d, ...c)
      }
    }
    far.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)), colour,
      { tone: (p) => 0.93 + 0.1 * Math.sin(p.x * 0.11 + p.y * 0.4) * Math.cos(p.z * 0.09) + 0.05 * Math.min(1, p.y / 40) })
  }
  ridge(0, 22, 12, 40, 0.6, '#97795a')
  ridge(50, 41, 17, 40, 2.4, '#a98d70')
}
