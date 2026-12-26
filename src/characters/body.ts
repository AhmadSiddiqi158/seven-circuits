// Sizes and joints of a person. No Three.js here, so poses can be tested in Node.

// Left is the person's own left, +x when they face +z.
export const JOINTS = [
  'pelvis', 'chest', 'head', 'eyes', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'cup',
] as const
export type Joint = (typeof JOINTS)[number]
export const J = Object.fromEntries(JOINTS.map((name, i) => [name, i])) as Record<Joint, number>

export type Body = {
  height: number
  girth: number         // 1 for an average man: scales widths, limbs and feet
  head: number          // chin to crown
  hip: number; thigh: number; shin: number; ankle: number
  hipWidth: number      // half the distance between the hip joints
  trunk: number         // hip joint to the bottom of the neck
  shoulder: number      // height of the shoulder joint above the hip
  shoulderWidth: number // half
  upper: number; fore: number
}

export type Build = 'man' | 'woman' | 'child'

export function makeBody(height: number, build: Build): Body {
  // Heads change little with age, which is what makes a child look like a child.
  const head = build === 'child' ? 0.262 : 0.272 + (height - 1.6) * 0.07
  const rest = height - head
  const girth = build === 'man' ? rest / 1.44 : build === 'woman' ? (rest / 1.44) * 0.92 : (rest / 1.44) * 1.04
  const hip = rest * (build === 'child' ? 0.575 : 0.6)
  const ankle = 0.078 * girth
  const trunk = rest * 0.972 - hip
  return {
    height, girth, head, hip, ankle,
    thigh: (hip - ankle) * 0.507, shin: (hip - ankle) * 0.493,
    hipWidth: 0.082 * girth,
    trunk, shoulder: trunk * 0.83, shoulderWidth: (build === 'woman' ? 0.158 : 0.172) * girth,
    upper: rest * 0.187, fore: rest * 0.168,
  }
}
/** Height of the point where the back bends. */
export const waist = (b: Body): number => b.trunk * 0.22
