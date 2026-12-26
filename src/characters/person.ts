// One animated person: the sculpted mesh, the cloth around the legs, poses, walking and breathing.
import { BufferGeometry, DoubleSide, Group, Matrix4, Mesh, MeshLambertMaterial, SkinnedMesh } from 'three'
import type { Pose } from '../types.ts'
import { damp, lerp, smoothstep } from '../engine/maths.ts'
import { J, makeBody, type Body, type Build } from './body.ts'
import { sculptPerson, type Garment, type Look } from './figure.ts'
import { SEAT, wheelchair } from './wheelchair.ts'
import { clipFor, footAt, gaitFor, mix, reachLeg, seated, UPRIGHT, walkingHip, type Arm, type Clip, type Shape } from './poses.ts'
import { Rig } from './rig.ts'
import { Skirt } from './skirt.ts'
import type { Palette } from './sculpt.ts'

export type PersonLook = Look & { build: Build; height: number; palette: Palette }

export interface Person {
  readonly root: Group
  readonly body: Body
  readonly triangles: number
  dress(look: PersonLook): void
  setPose(pose: Pose): void
  readonly pose: Pose
  /** Speed over the ground in metres per second. The legs follow it, so the feet do not slide. */
  setSpeed(mps: number): void
  update(dt: number): void
  dispose(): void
}

/** `carry` holds the left arm in place whatever the pose, for something held in the hand. `chair` seats the person in a wheelchair. */
export function createPerson(first: PersonLook, options: { quality: 'low' | 'high'; carry?: Arm; chair?: boolean }): Person {
  const detail = options.quality === 'high' ? 0.82 : 0.62
  const body = makeBody(first.height, first.build)
  const rig = new Rig(body)
  const root = new Group(), tilt = new Group()
  root.add(tilt)
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  const figure = new SkinnedMesh(new BufferGeometry(), material)
  // The joints are placed in the person's own space, so the mesh only adds the person's place in the world.
  figure.bindMode = 'detached'
  figure.bind(rig.skeleton, new Matrix4()) // without a matrix, Three.js would work the joints out again
  const cloth = new Mesh(new BufferGeometry(), material)
  for (const mesh of [figure, cloth]) {
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    tilt.add(mesh)
  }

  let skirt: Skirt
  let triangles = 0
  const dress = (look: PersonLook): void => {
    figure.geometry.dispose()
    cloth.geometry.dispose()
    const sculpt = sculptPerson(body, look, detail)
    cup(sculpt)
    if (options.chair) {
      const hip = rig.restingHip(seated(body))
      wheelchair(sculpt, body, rig, { ...hip, height: hip.height + SEAT })
    }
    figure.geometry = sculpt.build(look.palette)
    skirt = new Skirt(rig, look.garment as Garment, look.palette.main, detail)
    cloth.geometry = skirt.geometry
    triangles = sculpt.triangles + skirt.geometry.getIndex()!.count / 3
  }
  const cup = (sculpt: ReturnType<typeof sculptPerson>): void => {
    const hand = rig.bind.handR, g = body.girth
    sculpt.grid({
      tint: 'cup', across: 10, down: 4, closed: true, joint: J.cup,
      at: (u, v) => {
        const a = u * Math.PI * 2, r = [0.036, 0.041, 0.03, 0.03, 0][Math.round(v * 4)]! * g
        const along = [0.075, 0.075, -0.03, -0.03, -0.03][Math.round(v * 4)]! * g
        return { x: hand.x + (0.046 + Math.sin(a) * r / g) * g, y: hand.y - 0.075 * g + Math.cos(a) * r, z: hand.z + along, shade: v > 0.6 ? 0.8 : 1 }
      },
    })
  }

  let pose: Pose = 'stand'
  /** In the chair only the right arm and the head follow the pose. */
  const clipOf = (next: Pose): Clip => {
    const clip = clipFor(next, body)
    if (!options.chair) return clip
    const sitting = seated(body)
    return clip.map(({ shape, seconds }) => ({ seconds, shape: { ...sitting, nod: shape.nod, armR: next === 'stand' ? sitting.armR : shape.armR } }))
  }
  let clip: Clip = clipOf('stand')
  let shape: Shape = clip[0]!.shape, from = shape, part = 0, partAge = 0
  let speed = 0, shown = 0, phase = 0, age = 0, cupSize = 0
  let nextBlink = 2, blink = 0
  let sway = 0

  const setPose = (next: Pose): void => {
    if (next === pose && next !== 'throw' && next !== 'pickUp') return
    pose = next
    clip = clipOf(next)
    from = shape
    part = partAge = 0
  }

  dress(first)

  const update = (dt: number): void => {
    age += dt
    if (speed > 0.3 && !UPRIGHT.has(pose)) setPose('stand')

    const goal = clip[part]!
    if (partAge < goal.seconds) {
      partAge = Math.min(goal.seconds, partAge + dt)
      shape = mix(from, goal.shape, smoothstep(partAge / goal.seconds, 0, 1))
      if (partAge === goal.seconds && part < clip.length - 1) {
        from = goal.shape
        part++
        partAge = 0
      }
    }

    // Copy before adding movement, so that nothing builds up in the pose itself.
    const now = mix(shape, shape, 0)
    if (options.carry) now.armL = { ...options.carry }
    const breath = Math.sin(age * 1.5)
    now.bend += breath * 0.007
    now.nod -= breath * 0.005 - Math.sin(age * 0.43) * 0.012
    now.look += Math.sin(age * 0.31) * 0.045 * (1 - now.lie)

    shown = lerp(shown, speed, damp(16, dt))
    const gait = gaitFor(shown, body)
    phase = (phase + gait.rate * dt) % 1
    const drawn = gait.rate * gait.stride // the speed the legs show, which is less than the real one
    const walk = smoothstep(shown, 0.05, 0.7)
    const hip = rig.restingHip(now)
    if (options.chair) hip.height += SEAT
    hip.height = lerp(hip.height, body.hip, now.lie)
    hip.ahead *= 1 - now.lie
    if (walk > 0) {
      const stepHip = walkingHip(phase, gait, body)
      const l = reachLeg(stepHip, footAt(phase, gait, body), body, 0.02), r = reachLeg(stepHip, footAt(phase + 0.5, gait, body), body, 0.02)
      now.legL = mix(now.legL, l, walk)
      now.legR = mix(now.legR, r, walk)
      hip.height = lerp(hip.height, stepHip, walk)
      hip.ahead *= 1 - walk
      const pace = Math.min(1.25, drawn / 1.6) * walk
      const reach = Math.sin((phase - gait.ground / 2) * Math.PI * 2)
      now.lean += 0.012 * pace
      now.bend += 0.01 * pace
      now.twist += 0.06 * pace * -reach
      now.look += 0.05 * pace * reach
      if (pose === 'stand') {
        const bent = 0.35
        const move = (arm: Arm, way: number): Arm => ({
          ...arm, out: arm.out - 0.02 * pace, up: arm.up + 0.17 * bent * pace + 0.05 * pace * Math.max(0, way),
          front: arm.front + 0.1 * bent * pace + 0.3 * pace * way, elbowFront: -1, flex: 0,
        })
        // Each arm goes with the opposite leg.
        if (!options.carry) now.armL = mix(now.armL, move(now.armL, reach), walk)
        now.armR = mix(now.armR, move(now.armR, -reach), walk)
      }
    }

    if (age > nextBlink) {
      blink = 1
      nextBlink = age + 2.4 + ((age * 7919) % 2.6)
    }
    blink = Math.max(0, blink - dt * 7)
    const eyesShut = pose === 'sleep' && partAge >= clip[part]!.seconds * 0.7 ? 1 : Math.sin(blink * Math.PI)
    cupSize = lerp(cupSize, pose === 'drink' ? 1 : 0, damp(14, dt))

    rig.solve(now, hip, eyesShut, cupSize)
    const side = body.shoulderWidth + 0.055 * body.girth
    tilt.rotation.z = (now.lie * Math.PI) / 2
    tilt.position.set(now.lie * body.height * 0.5, now.lie * side, 0)

    sway = lerp(sway, -0.03 * drawn, damp(9, dt))
    skirt.update(sway)
  }
  update(0)

  return {
    root, body,
    get triangles() { return triangles },
    get pose() { return pose },
    dress, setPose,
    setSpeed(mps) { speed = Math.max(0, mps) },
    update,
    dispose() {
      figure.geometry.dispose()
      cloth.geometry.dispose()
      material.dispose()
      rig.dispose()
      root.removeFromParent()
    },
  }
}
