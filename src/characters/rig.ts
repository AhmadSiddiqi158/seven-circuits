// Turns a Shape into joint positions. Joints are placed directly, without a parent chain, because the hands
// and feet are given as places to reach.
import { Bone, Matrix4, Quaternion, Skeleton, Vector3 } from 'three'
import { JOINTS, waist, type Body, type Joint } from './body.ts'
import type { Arm, Leg, Shape } from './poses.ts'

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)
const about = (axis: Vector3, angle: number): Quaternion => new Quaternion().setFromAxisAngle(axis, angle)

/** Joint positions while standing with the arms straight down: the pose the mesh is sculpted in. */
export function bindPositions(b: Body): Record<Joint, Vector3> {
  const at = (x: number, y: number, z = 0): Vector3 => new Vector3(x, y, z)
  const shoulder = b.hip + b.shoulder, neck = b.hip + b.trunk
  const side = (s: 1 | -1) => ({
    arm: at(s * b.shoulderWidth, shoulder), fore: at(s * b.shoulderWidth, shoulder - b.upper),
    hand: at(s * b.shoulderWidth, shoulder - b.upper - b.fore),
    thigh: at(s * b.hipWidth, b.hip), shin: at(s * b.hipWidth, b.hip - b.thigh), foot: at(s * b.hipWidth, b.ankle),
  })
  const l = side(1), r = side(-1)
  return {
    pelvis: at(0, b.hip), chest: at(0, b.hip + waist(b)), head: at(0, neck + 0.02 * b.girth, 0), eyes: headCentre(b).setZ(0),
    armL: l.arm, foreL: l.fore, handL: l.hand, armR: r.arm, foreR: r.fore, handR: r.hand,
    thighL: l.thigh, shinL: l.shin, footL: l.foot, thighR: r.thigh, shinR: r.shin, footR: r.foot, cup: r.hand.clone(),
  }
}
export const headCentre = (b: Body): Vector3 => new Vector3(0, b.height - b.head / 2, 0.012 * b.girth)

export class Rig {
  readonly bones: Bone[]
  readonly skeleton: Skeleton
  readonly bind: Record<Joint, Vector3>
  readonly at = Object.fromEntries(JOINTS.map((n) => [n, new Vector3()])) as Record<Joint, Vector3>
  readonly turn = Object.fromEntries(JOINTS.map((n) => [n, new Quaternion()])) as Record<Joint, Quaternion>
  readonly body: Body

  constructor(body: Body) {
    this.body = body
    this.bind = bindPositions(body)
    this.bones = JOINTS.map(() => {
      const bone = new Bone()
      bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false
      return bone
    })
    this.skeleton = new Skeleton(this.bones, JOINTS.map((n) => new Matrix4().setPosition(this.bind[n].clone().negate())))
  }

  /** Where the hips are when the lowest of the knees and feet is on the ground and the toes have not moved. */
  restingHip(shape: Shape): { height: number; ahead: number } {
    const g = this.body.girth
    let low = Infinity, toes = 0
    for (const [leg, side] of [[shape.legL, 'L'], [shape.legR, 'R']] as const) {
      this.placeLeg(leg, side, new Vector3())
      const foot = this.turn[`foot${side}`], ankle = this.at[`foot${side}`]
      for (const z of [-0.05 * g, 0.14 * g]) low = Math.min(low, new Vector3(0, -this.body.ankle, z).applyQuaternion(foot).add(ankle).y)
      low = Math.min(low, this.at[`shin${side}`].y - 0.05 * g)
      toes += new Vector3(0, -this.body.ankle, 0.13 * g).applyQuaternion(foot).add(ankle).z / 2
    }
    return { height: -low, ahead: 0.13 * g - toes }
  }

  solve(shape: Shape, hip: { height: number; ahead: number }, blink = 0, cup = 0): void {
    const { body: b, at, turn, bind } = this
    at.pelvis.set(0, hip.height, hip.ahead)
    turn.pelvis.copy(about(X, shape.lean))
    at.chest.copy(Y).multiplyScalar(waist(b)).applyQuaternion(turn.pelvis).add(at.pelvis)
    turn.chest.copy(about(X, shape.lean + shape.bend)).multiply(about(Y, shape.twist))
    const onChest = (p: Vector3): Vector3 => p.applyQuaternion(turn.chest).add(at.chest)
    at.head.copy(onChest(bind.head.clone().sub(bind.chest)))
    turn.head.copy(turn.chest).multiply(about(X, shape.nod)).multiply(about(Y, shape.look))
    at.eyes.copy(bind.eyes).sub(bind.head).applyQuaternion(turn.head).add(at.head)
    turn.eyes.copy(turn.head)

    const hips = at.pelvis.clone()
    this.placeLeg(shape.legL, 'L', hips)
    this.placeLeg(shape.legR, 'R', hips)
    this.placeArm(shape.armL, 'L', onChest)
    this.placeArm(shape.armR, 'R', onChest)
    at.cup.copy(at.handR)
    turn.cup.copy(turn.handR)

    const size = new Vector3()
    JOINTS.forEach((name, i) => {
      size.setScalar(name === 'cup' ? Math.max(0.001, cup) : 1)
      if (name === 'eyes') size.y = 1 - 0.92 * blink
      this.bones[i]!.matrixWorld.compose(at[name], turn[name], size)
    })
  }

  private placeLeg(leg: Leg, side: 'L' | 'R', hips: Vector3): void {
    const { body: b, at, turn } = this, s = side === 'L' ? 1 : -1
    const thigh = turn[`thigh${side}`].copy(about(Z, s * leg.splay)).multiply(about(X, -leg.thigh))
    const shin = turn[`shin${side}`].copy(about(Z, s * leg.splay)).multiply(about(X, leg.knee - leg.thigh))
    turn[`foot${side}`].copy(about(Y, s * 0.09)).multiply(about(X, leg.foot))
    at[`thigh${side}`].set(s * b.hipWidth, 0, 0).add(hips)
    at[`shin${side}`].set(0, -b.thigh, 0).applyQuaternion(thigh).add(at[`thigh${side}`])
    at[`foot${side}`].set(0, -b.shin, 0).applyQuaternion(shin).add(at[`shin${side}`])
  }

  private placeArm(arm: Arm, side: 'L' | 'R', onChest: (p: Vector3) => Vector3): void {
    const { body: b, at, turn } = this, s = side === 'L' ? 1 : -1
    const reach = b.upper + b.fore, high = b.shoulder - waist(b)
    const shoulder = at[`arm${side}`].copy(onChest(new Vector3(s * b.shoulderWidth, high, 0)))
    const to = onChest(new Vector3(s * arm.out * reach, high + arm.up * reach, arm.front * reach)).sub(shoulder)
    const far = Math.min(to.length(), reach * 0.998)
    to.normalize()
    const pole = new Vector3(s * arm.elbowOut, arm.elbowUp, arm.elbowFront).applyQuaternion(turn.chest)
    pole.addScaledVector(to, -pole.dot(to)).normalize()
    const along = (b.upper ** 2 - b.fore ** 2 + far ** 2) / (2 * far)
    const aside = Math.sqrt(Math.max(0, b.upper ** 2 - along ** 2))
    const elbow = at[`fore${side}`].copy(shoulder).addScaledVector(to, along).addScaledVector(pole, aside)
    const hand = at[`hand${side}`].copy(shoulder).addScaledVector(to, far)

    // The arm bends about one axis, like a real elbow, so both halves share it.
    const upper = elbow.clone().sub(shoulder).normalize(), fore = hand.clone().sub(elbow).normalize()
    const hinge = to.clone().cross(pole).normalize()
    const face = (down: Vector3): Quaternion => {
      const y = down.clone().negate()
      return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(hinge, y, hinge.clone().cross(y)))
    }
    turn[`arm${side}`].copy(face(upper))
    turn[`fore${side}`].copy(face(fore))
    turn[`hand${side}`].copy(turn[`fore${side}`]).multiply(about(Y, s * arm.roll)).multiply(about(Z, s * arm.flex))
  }

  dispose(): void {
    this.skeleton.dispose()
  }
}
