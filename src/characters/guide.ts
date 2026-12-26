import type { Object3D } from 'three'
import type { Ground, Pose, Vec2 } from '../types.ts'
import { clamp, headingOf, wrapAngle } from '../engine/maths.ts'
import { createPerson } from './person.ts'
import type { Arm } from './poses.ts'

const DEG = Math.PI / 180
const PACE = 2.6
/** The left arm holds the flag up and to the side in every pose, clear of her face. */
const CARRY: Arm = { out: 0.56, up: -0.5, front: 0.26, elbowOut: 0.05, elbowUp: -1, elbowFront: -0.6, roll: 26 * DEG, flex: 0 }

export interface Guide {
  readonly root: Object3D
  readonly triangles: number
  readonly walking: boolean
  setPose(pose: Pose): void
  /** Turns to face a place. */
  face(at: Vec2): void
  /** Turns to a place and points at it. setPose('stand') lowers the arm. */
  pointAt(at: Vec2): void
  /** Walks in a straight line. Resolves true on arrival, or false if sent elsewhere first. */
  walkTo(at: Vec2): Promise<boolean>
  update(dt: number): void
  dispose(): void
}

/** Salma, who shows the way: an invented, ordinary guide with a small plain flag. */
export function createGuide({ quality, ground = () => 0 }: { quality: 'low' | 'high'; ground?: Ground }): Guide {
  const person = createPerson({
    build: 'woman', height: 1.68, garment: 'coat', hair: 'covered', flag: true,
    palette: {
      skin: 0xc08a64, hair: 0x4a372c, main: 0x1f5a44, accent: 0xd9c3a0, under: 0x33403c, lip: 0x9d5a4e,
      dark: 0x2a1d18, light: 0xf4f1ea, shoe: 0x5b4030, prop: 0x8a6b4a, cup: 0x6fa3c7,
    },
  }, { quality, carry: CARRY })
  const { root } = person
  let heading: number | null = null
  let goal: { at: Vec2; done(arrived: boolean): void } | null = null

  const face = (at: Vec2): void => { heading = headingOf(at.x - root.position.x, at.z - root.position.z) }
  const stop = (arrived: boolean): void => {
    goal?.done(arrived)
    goal = null
  }
  return {
    root,
    get triangles() { return person.triangles },
    get walking() { return goal !== null },
    setPose: person.setPose,
    face,
    pointAt(at) {
      face(at)
      person.setPose('point')
    },
    walkTo(at) {
      stop(false)
      person.setPose('stand')
      return new Promise((done) => { goal = { at: { x: at.x, z: at.z }, done } })
    },
    update(dt) {
      let speed = 0
      if (goal) {
        const { x, z } = goal.at, left = Math.hypot(x - root.position.x, z - root.position.z)
        if (left < 0.05) stop(true)
        else {
          face(goal.at)
          speed = Math.min(PACE, left * 5)
          const step = Math.min(left, speed * dt)
          root.position.x += ((x - root.position.x) / left) * step
          root.position.z += ((z - root.position.z) / left) * step
        }
      }
      root.position.y = ground(root.position)
      if (heading !== null) {
        const gap = wrapAngle(heading - root.rotation.y)
        root.rotation.y += clamp(gap, -360 * DEG * dt, 360 * DEG * dt)
      }
      person.setSpeed(speed)
      person.update(dt)
    },
    dispose() {
      stop(false)
      person.dispose()
    },
  }
}
