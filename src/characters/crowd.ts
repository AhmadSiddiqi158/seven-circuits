// Ordinary pilgrims around the player. Each kind of person is one instanced mesh, so a hundred people cost a few
// draw calls. They walk in the shader; here they only move, and step aside for the player.
import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3, Vector4, type WebGLProgramParametersWithUniforms,
} from 'three'
import type { Ground, Vec2 } from '../types.ts'
import { disposeTree } from '../engine/dispose.ts'
import { blobGeometry } from '../engine/markers.ts'
import { clamp, damp, forward, headingOf, lerp, seeded } from '../engine/maths.ts'
import { ringForward, ringPace, ringPoint, type Ring } from '../engine/ring.ts'
import { J, makeBody } from './body.ts'
import { sculptPerson, type Garment, type Look } from './figure.ts'
import { clipFor, seated, type Shape } from './poses.ts'
import { Rig } from './rig.ts'
import type { Palette } from './sculpt.ts'
import { Skirt } from './skirt.ts'
import { SEAT, wheelchair } from './wheelchair.ts'

export type CrowdLayout =
  /** Anticlockwise around the ring, on lanes from `inner` to `outer` times its size. */
  | { kind: 'ring'; ring: Ring; inner?: number; outer?: number }
  /** Both ways between two places, everyone keeping to the right. `width` is the whole path. */
  | { kind: 'lane'; from: Vec2; to: Vec2; width: number }
  /** Still, in rows that face `heading`. */
  | { kind: 'rows'; centre: Vec2; heading: number; columns: number; gap?: number; pose: 'stand' | 'sit' }
export type CrowdOptions = {
  count: number                                   // 0 to 150: the most this crowd will show
  seed: number
  layout: CrowdLayout
  clothes?: 'ihram' | 'everyday'                  // the men's clothes
  avoid?: { x: number; z: number; r: number }[]   // things to walk around
  ground?: Ground                                 // flat when left out
}
export interface Crowd {
  readonly root: Group
  readonly count: number
  /** Shows fewer people, or up to the first count again. */
  setCount(count: number): void
  /** `heading` keeps the way in front of the player clear. Leave update out to have the crowd stand still. */
  update(dt: number, player?: Vec2, heading?: number): void
  dispose(): void
}

const DETAIL = 0.27
const SKINS = [0xf0c8a4, 0xe0ac85, 0xcf9a70, 0xb98058, 0x9c6844, 0x7d4f33, 0x5f3b27]
const HAIRS = [0x241b18, 0x2f231e, 0x3d2c22, 0x8b8782, 0xd9d6d0]
const DRESSES = [0x2d3950, 0x33333b, 0x5b6550, 0x6d5444, 0x5d3f5b, 0x7e8893, 0xa79a86, 0x35615f, 0x8a5a58]
const SCARVES = [0xf2f0ea, 0xe3d8c4, 0xa9b4c0, 0x3a3a42, 0xc99f9a, 0x8fa9c4, 0xb9c3a8]
const SHIRTS = [0xe9e6de, 0xb9c4cf, 0x8c9a86, 0xa79a86, 0x6d7f96, 0xd3c6ac]
const WHITES = [0xfbfaf6, 0xf5f3ec, 0xf8f8f8]

type Kind = 'man' | 'woman' | 'wheelchair'

export function createCrowd({ count: most, seed, layout, clothes = 'ihram', avoid = [], ground = () => 0 }: CrowdOptions): Crowd {
  const random = seeded(seed)
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!
  const sitting = layout.kind === 'rows' && layout.pose === 'sit'
  const root = new Group()

  const people = Array.from({ length: most }, (_, i) => {
    const roll = random()
    const kind: Kind = !sitting && roll < 0.05 ? 'wheelchair' : roll < 0.52 ? 'man' : 'woman'
    return {
      kind, order: i, track: trackFor(layout, i, most, random),
      size: kind === 'wheelchair' ? 1 : 0.91 + random() * 0.14,
      phase: random() * Math.PI * 2, rate: 5.9 + random() * 0.7, slot: 0, // at most 2.1 steps a second
      asideX: 0, asideZ: 0, heading: 0, x: 0, z: 0,
    }
  })
  type Person = (typeof people)[number]

  const player = { value: new Vector4(0, 0, 0, 0) } // w: 1 when there is a player to keep in view
  const material = crowdMaterial(player)
  const groups = (['man', 'woman', 'wheelchair'] as const).flatMap((kind) => {
    const members = people.filter((p) => p.kind === kind)
    if (members.length === 0) return []
    const geometry = bake(kind, clothes, sitting)
    const mesh = new InstancedMesh(geometry, material, members.length)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    const walk = new InstancedBufferAttribute(new Float32Array(members.length * 2), 2).setUsage(DynamicDrawUsage)
    const paint = (list: readonly number[]): InstancedBufferAttribute => {
      const c = new Color()
      return new InstancedBufferAttribute(new Float32Array(members.flatMap(() => c.set(pick(list)).toArray())), 3)
    }
    geometry.setAttribute('walk', walk)
    geometry.setAttribute('skinTone', paint(SKINS))
    geometry.setAttribute('mainTone', paint(kind === 'woman' ? DRESSES : clothes === 'ihram' ? WHITES : SHIRTS))
    geometry.setAttribute('accentTone', paint(SCARVES))
    geometry.setAttribute('hairTone', paint(kind === 'wheelchair' ? HAIRS.slice(3) : HAIRS))
    members.forEach((p, i) => { p.slot = i })
    root.add(mesh)
    return [{ mesh, members, walk }]
  })
  const blobs = new InstancedMesh(blobGeometry(0.48, 10), new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }), Math.max(1, most))
  blobs.instanceMatrix.setUsage(DynamicDrawUsage)
  blobs.frustumCulled = false
  root.add(blobs)

  let shown = most
  const matrix = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), scale = new Vector3()

  const move = (p: Person, dt: number, person: Vec2 | undefined, way: Vec2 | null): void => {
    const spot = p.track.step(dt)
    let wantX = 0, wantZ = 0
    const giveWay = (x: number, z: number, room: number): void => {
      let dx = spot.x + wantX - x, dz = spot.z + wantZ - z
      const far = Math.hypot(dx, dz)
      if (far >= room) return
      if (far < 0.01) {
        dx = Math.cos(spot.heading)
        dz = -Math.sin(spot.heading)
      }
      const size = Math.hypot(dx, dz)
      wantX += (dx / size) * (room - far)
      wantZ += (dz / size) * (room - far)
    }
    for (const a of avoid) giveWay(a.x, a.z, a.r + 0.5)
    if (person) {
      giveWay(person.x, person.z, 1.2)
      // The way ahead of the player stays open for 2.5 m.
      if (way) giveWay(person.x + way.x * 1.4, person.z + way.z * 1.4, 1.2)
    }
    const ease = dt === 0 ? 1 : damp(5, dt)
    p.asideX = lerp(p.asideX, wantX, ease)
    p.asideZ = lerp(p.asideZ, wantZ, ease)
    p.x = spot.x + p.asideX
    p.z = spot.z + p.asideZ
    p.heading = spot.heading
    if (person) {
      // The easing can lag behind a running player. Never overlap.
      const dx = p.x - person.x, dz = p.z - person.z, far = Math.hypot(dx, dz)
      if (far < 0.75) {
        const size = far || 1
        p.x = person.x + (far ? dx / size : 1) * 0.75
        p.z = person.z + (far ? dz / size : 0) * 0.75
      }
    }
    if (spot.speed > 0) p.phase = (p.phase + dt * p.rate) % (Math.PI * 2)
  }

  const update = (dt: number, person?: Vec2, heading?: number): void => {
    player.value.set(person?.x ?? 0, 1.1 + (person ? ground(person) : 0), person?.z ?? 0, person ? 1 : 0)
    const way = heading === undefined ? null : forward(heading)
    let blob = 0
    people.forEach((p, i) => {
      if (i >= shown) return
      move(p, dt, person, way)
      blobs.setMatrixAt(blob++, matrix.makeTranslation(p.x, ground(p) + 0.012, p.z))
    })
    blobs.count = blob
    blobs.instanceMatrix.needsUpdate = true
    for (const { mesh, members, walk } of groups) {
      // Members are in the same order as `people`, so the ones to hide are always at the end.
      let n = 0
      for (const p of members) {
        if (p.order >= shown) break
        turn.setFromAxisAngle(up, p.heading)
        mesh.setMatrixAt(n, matrix.compose(at.set(p.x, ground(p), p.z), turn, scale.setScalar(p.size)))
        walk.setXY(n, p.phase, p.track.moving && p.kind !== 'wheelchair' ? 0.4 : 0)
        n++
      }
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = walk.needsUpdate = true
    }
  }
  update(0)

  return {
    root,
    get count() { return shown },
    setCount(next) {
      shown = clamp(Math.round(next), 0, most)
      update(0)
    },
    update,
    dispose: () => disposeTree(root),
  }
}

type Track = { moving: boolean; step(dt: number): Vec2 & { heading: number; speed: number } }

/** Everyone in a lane walks at the same speed, so nobody ever walks through the person ahead. */
function trackFor(layout: CrowdLayout, i: number, most: number, random: () => number): Track {
  if (layout.kind === 'ring') {
    const { ring, inner = 1, outer = 2 } = layout
    const lanes = Math.max(1, Math.floor(((outer - inner) * Math.min(ring.rx, ring.rz)) / 0.95))
    const lane = i % lanes, scale = lerp(inner, outer, (lane + 0.5) / lanes)
    const speed = 2.6 + 0.6 * (((lane * 7) % lanes) / lanes)
    const inLane = Math.ceil(most / lanes), place = Math.floor(i / lanes)
    let angle = ((place + 0.3 * random() + (lane * 0.618)) / inLane) * Math.PI * 2
    return {
      moving: true,
      step(dt) {
        angle += (speed * dt) / ringPace(angle, ring, scale)
        const p = ringPoint(angle, ring, scale)
        return { ...p, heading: ringForward(p, ring, speed), speed }
      },
    }
  }
  if (layout.kind === 'lane') {
    // A long loop: along the right-hand side, round the end, and back along the other side.
    const { from, to, width } = layout
    const length = Math.hypot(to.x - from.x, to.z - from.z), way = headingOf(to.x - from.x, to.z - from.z), f = forward(way)
    const lanes = Math.max(1, Math.floor((width / 2 - 0.4) / 0.9)), lane = i % lanes
    const side = 0.6 + (lane + 0.5) * ((width / 2 - 0.6) / lanes)
    const speed = 2.5 + 0.5 * (((lane * 5) % lanes) / lanes)
    const curve = Math.PI * side, total = 2 * (length + curve)
    const inLane = Math.ceil(most / lanes)
    let gone = ((Math.floor(i / lanes) + 0.3 * random() + lane * 0.618) / inLane) * total
    return {
      moving: true,
      step(dt) {
        gone = (gone + speed * dt) % total
        const back = gone >= length + curve, part = back ? gone - length - curve : gone
        const turn = part > length ? (part - length) / side : 0
        // Along the way out, right of the middle; `along` and `right` are swapped over for the way back.
        const along = part > length ? length + Math.sin(turn) * side : part, right = part > length ? Math.cos(turn) * side : side
        const sign = back ? -1 : 1, base = back ? to : from
        return {
          x: base.x + (f.x * along - f.z * right) * sign, z: base.z + (f.z * along + f.x * right) * sign,
          heading: way + (back ? Math.PI : 0) + turn, speed,
        }
      },
    }
  }
  const { centre, heading, columns, gap = 1.1 } = layout
  const rows = Math.ceil(most / columns)
  // Fill in a scattered order, so that fewer people still fill the whole space.
  const seat = scattered(i, most)
  const f = forward(heading)
  const across = ((seat % columns) - (columns - 1) / 2) * gap + (random() - 0.5) * 0.12
  const along = -(Math.floor(seat / columns) - (rows - 1) / 2) * gap * 1.25 + (random() - 0.5) * 0.12
  const spot = { x: centre.x + f.x * along + f.z * across, z: centre.z + f.z * along - f.x * across, heading: heading + (random() - 0.5) * 0.12, speed: 0 }
  return { moving: false, step: () => spot }
}
/** Visits every number below `most` once, in jumps. */
function scattered(i: number, most: number): number {
  const divides = (a: number, b: number): number => (b === 0 ? a : divides(b, a % b))
  let jump = Math.max(1, Math.round(most * 0.618))
  while (divides(jump, most) !== 1) jump++
  return (i * jump) % most
}

/** A person in a fixed pose, with the numbers the shader needs to make them walk. */
function bake(kind: Kind, clothes: 'ihram' | 'everyday', sitting: boolean): BufferGeometry {
  const woman = kind === 'woman'
  const body = makeBody(woman ? 1.65 : 1.74, woman ? 'woman' : 'man')
  const garment: Garment = woman ? 'dress' : clothes === 'ihram' ? 'ihram' : 'longShirt'
  const look: Look = { garment, hair: woman ? 'covered' : 'short', ...(!woman && { beard: 'short' as const }) }
  const palette: Palette = {
    skin: 0xffffff, main: 0xffffff, accent: 0xffffff, hair: 0xffffff, under: 0xd8d2c6, shoe: 0x6b4a34, dark: 0x2a1d18,
    light: 0xe9e4da, lip: 0x9c5a4a, prop: 0x3b4048, cup: 0xffffff,
  }
  const rig = new Rig(body)
  const shape: Shape = kind === 'wheelchair' ? seated(body) : clipFor(sitting ? 'sit' : 'stand', body).at(-1)!.shape
  const hip = rig.restingHip(shape)
  if (kind === 'wheelchair') hip.height += SEAT
  rig.solve(shape, hip)

  const sculpt = sculptPerson(body, look, DETAIL)
  if (kind === 'wheelchair') wheelchair(sculpt, body, rig, hip)
  const figure = sculpt.build(palette, true)
  const skirt = new Skirt(rig, garment, 0xffffff, DETAIL)
  skirt.update()
  const cloth = skirt.geometry

  const count = figure.getAttribute('position').count, extra = cloth.getAttribute('position').count
  const spots = new Float32Array((count + extra) * 3), normals = new Float32Array((count + extra) * 3), colors = new Float32Array((count + extra) * 3)
  const move = new Float32Array((count + extra) * 3) // which colour, share of the swing, height it swings from
  const joints = figure.getAttribute('skinIndex'), shares = figure.getAttribute('skinWeight'), slots = figure.getAttribute('slot')
  const from = figure.getAttribute('position'), facing = figure.getAttribute('normal')
  const walks = kind !== 'wheelchair' && !sitting
  const shoulder = body.hip + body.shoulder
  const p = new Vector3(), q = new Vector3(), sum = new Vector3(), bone = new Matrix4()

  for (let i = 0; i < count; i++) {
    for (const [source, target, direction] of [[from, spots, false], [facing, normals, true]] as const) {
      sum.set(0, 0, 0)
      for (let k = 0; k < 3; k++) {
        const share = shares.getComponent(i, k), joint = joints.getComponent(i, k)
        if (share === 0) continue
        bone.multiplyMatrices(rig.bones[joint]!.matrixWorld, rig.skeleton.boneInverses[joint]!)
        p.fromBufferAttribute(source, i)
        sum.addScaledVector(direction ? p.transformDirection(bone) : q.copy(p).applyMatrix4(bone), share)
      }
      sum.toArray(target, i * 3)
    }
    let swing = 0, pivot = body.hip
    for (let k = 0; k < 2; k++) {
      const joint = joints.getComponent(i, k), share = shares.getComponent(i, k)
      if (joint >= J.thighL && joint <= J.footL) swing += share
      else if (joint >= J.thighR && joint <= J.footR) swing -= share
      else if (joint >= J.armL && joint <= J.handL) { swing -= share * 0.75; pivot = shoulder }
      else if (joint >= J.armR && joint <= J.handR) { swing += share * 0.75; pivot = shoulder }
    }
    move.set([slots.getX(i), walks ? swing : 0, pivot], i * 3)
  }
  colors.set(figure.getAttribute('color').array)
  spots.set(cloth.getAttribute('position').array, count * 3)
  normals.set(cloth.getAttribute('normal').array, count * 3)
  colors.set(cloth.getAttribute('color').array, count * 3)
  for (let i = 0; i < extra; i++) {
    const x = cloth.getAttribute('position').getX(i)
    move.set([2, walks ? clamp(x / (body.hipWidth * 1.1), -1, 1) * 1.05 : 0, -body.hip], (count + i) * 3)
  }
  const index = [...figure.getIndex()!.array, ...Array.from(cloth.getIndex()!.array, (n) => n + count)]
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(spots, 3))
  g.setAttribute('normal', new BufferAttribute(normals, 3))
  g.setAttribute('color', new BufferAttribute(colors, 3))
  g.setAttribute('move', new BufferAttribute(move, 3))
  g.setIndex(index)
  figure.dispose()
  cloth.dispose()
  rig.dispose()
  return g
}

function crowdMaterial(player: { value: Vector4 }): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true, side: 2 })
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.player = player
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 move; attribute vec2 walk;
        attribute vec3 skinTone; attribute vec3 mainTone; attribute vec3 accentTone; attribute vec3 hairTone;
        uniform vec4 player; varying float vHide;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vColor.rgb *= move.x < 0.5 ? vec3(1.0) : move.x < 1.5 ? skinTone : move.x < 2.5 ? mainTone : move.x < 3.5 ? accentTone : hairTone;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float pivot = abs(move.z), swing = move.y * sin(walk.x) * walk.y, low = max(0.0, 1.0 - position.y / pivot);
        // Cloth (marked by a negative height) spans both legs: its front goes with the leg in front, its back with the other.
        if (move.z < 0.0 && swing * position.z < 0.0) swing *= 0.3;
        float dy = position.y - pivot, c = cos(swing), s = sin(swing);
        transformed.y = pivot + dy * c + position.z * s;
        transformed.z = position.z * c - dy * s;
        // The leg on its way forwards lifts. The body sinks as the legs open, so one foot is always on the floor.
        transformed.y += low * max(0.0, move.y * cos(walk.x)) * walk.y * 0.1 - 0.85 * (1.0 - cos(sin(walk.x) * walk.y));
        // People between the camera and the player thin out, so the player is never hidden.
        vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 sight = player.xyz - cameraPosition;
        float along = dot(base.xz - cameraPosition.xz, sight.xz) / max(0.01, dot(sight.xz, sight.xz));
        float apart = distance(base.xz, cameraPosition.xz + sight.xz * along);
        float height = cameraPosition.y + sight.y * along - base.y; // above the ground they stand on
        vHide = player.w * step(0.0, along) * step(along, 0.96) * (1.0 - smoothstep(0.55, 0.95, apart)) * (1.0 - smoothstep(1.9, 2.4, height));
        // Someone right in front of the camera would fill the picture: they go completely.
        vHide = max(vHide, 1.5 * (1.0 - smoothstep(1.6, 3.0, distance(base + vec3(0.0, 1.2, 0.0), cameraPosition))));`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHide;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec2 cell = mod(floor(gl_FragCoord.xy), 2.0);
        if (vHide * 0.75 > (cell.x * 2.0 + abs(cell.x - cell.y)) * 0.25 + 0.05) discard;`)
  }
  return material
}
