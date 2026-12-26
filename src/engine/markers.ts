import {
  BackSide, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
} from 'three'
import type { Ground, Vec2 } from '../types.ts'
import { disposeTree } from './dispose.ts'

// Shape and a contrasting edge carry the meaning, so the markers also read without colour.
export type MarkerColors = 'day' | 'night'
const COLORS: Record<MarkerColors, { guide: number; edge: number }> = {
  day: { guide: 0x1e6b52, edge: 0xffffff },
  night: { guide: 0xf0b429, edge: 0x17213d },
}
type Options = { colors?: MarkerColors; reducedMotion?: boolean; ground?: Ground }

type Rgba = [number, number, number, number]
const rgba = (hex: number, alpha: number): Rgba => {
  const c = new Color(hex)
  return [c.r, c.g, c.b, alpha]
}

class Flat {
  spots: number[] = []
  colors: number[] = []
  index: number[] = []
  /** A filled shape lying on the ground, given as corners that fan out from the first. */
  fan(corners: readonly (readonly [number, number])[], color: Rgba): void {
    const start = this.spots.length / 3
    for (const [x, z] of corners) {
      this.spots.push(x, 0, z)
      this.colors.push(...color)
    }
    for (let i = 2; i < corners.length; i++) this.index.push(start, start + i - 1, start + i)
  }
  /** Rings from the centre outwards. Each stop is a radius and a colour, blended to the next one. */
  rings(stops: readonly [number, Rgba][], segments: number): void {
    const start = this.spots.length / 3
    stops.forEach(([radius, color], ring) => {
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2
        this.spots.push(Math.sin(a) * radius, 0, Math.cos(a) * radius)
        this.colors.push(...color)
        if (ring === 0) continue
        const next = (i + 1) % segments, inner = start + (ring - 1) * segments, outer = start + ring * segments
        this.index.push(inner + i, outer + i, outer + next, inner + i, outer + next, inner + next)
      }
    })
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.spots), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colors), 4))
    g.setIndex(this.index)
    return g
  }
}
const paint = (): MeshBasicMaterial => new MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
})
const flatMesh = (flat: Flat, height: number): Mesh => {
  const mesh = new Mesh(flat.geometry(), paint())
  mesh.position.y = height
  return mesh
}

export function blobGeometry(radius: number, segments = 20): BufferGeometry {
  const flat = new Flat()
  flat.rings([[0, rgba(0x0c1020, 0.42)], [radius * 0.5, rgba(0x0c1020, 0.27)], [radius, rgba(0x0c1020, 0)]], segments)
  return flat.geometry()
}
/** A soft dark disc that stands in for a real shadow. */
export function createBlobShadow(radius: number): Mesh {
  const blob = new Mesh(blobGeometry(radius), paint())
  blob.position.y = 0.015
  return blob
}

export interface Goal {
  readonly root: Group
  /** `pin` adds an arrow above the ring. Leave it out in the mosque. */
  show(at: Vec2, options?: { radius?: number; pin?: boolean }): void
  hide(): void
  update(dt: number): void
  dispose(): void
}

/** "Go here": a flat ring on the ground, with an optional pin above it. Also marks the pilgrim in the still view. */
export function createGoal(options: Options = {}): Goal {
  const { guide, edge } = COLORS[options.colors ?? 'day']
  const root = new Group()
  root.visible = false
  const flat = new Flat()
  flat.rings([[0, rgba(guide, 0.08)], [0.8, rgba(guide, 0.22)]], 48)
  flat.rings([[0.78, rgba(edge, 0.9)], [0.82, rgba(edge, 0.9)]], 48)
  flat.rings([[0.82, rgba(guide, 1)], [0.96, rgba(guide, 1)]], 48)
  flat.rings([[0.96, rgba(edge, 0.9)], [1, rgba(edge, 0.9)]], 48)
  const ring = flatMesh(flat, 0.022)

  const pin = new Group()
  const shape = new ConeGeometry(0.26, 0.6, 4).rotateX(Math.PI)
  const rim = new Mesh(shape, new MeshBasicMaterial({ color: edge, side: BackSide, toneMapped: false }))
  rim.scale.setScalar(1.22)
  pin.add(new Mesh(shape, new MeshBasicMaterial({ color: guide, toneMapped: false })), rim)
  root.add(ring, pin)

  /** Bends the ring to the ground, so it does not float over a ramp. */
  const lay = (ground: Ground, at: Vec2, radius: number): void => {
    const spots = ring.geometry.getAttribute('position'), middle = ground(at)
    for (let i = 0; i < spots.count; i++) spots.setY(i, ground({ x: at.x + spots.getX(i) * radius, z: at.z + spots.getZ(i) * radius }) - middle)
    spots.needsUpdate = true
    ring.geometry.computeBoundingSphere()
  }

  let age = 0
  const pose = (): void => {
    if (!options.reducedMotion) pin.position.y = 2.5 + Math.sin(age * 2.6) * 0.09
  }
  pin.position.y = 2.5
  return {
    root,
    show(at, { radius = 1, pin: withPin = false } = {}) {
      if (options.ground && (root.position.x !== at.x || root.position.z !== at.z || ring.scale.x !== radius)) lay(options.ground, at, radius)
      root.position.set(at.x, options.ground?.(at) ?? 0, at.z)
      ring.scale.set(radius, 1, radius)
      pin.visible = withPin
      root.visible = true
    },
    hide() { root.visible = false },
    update(dt) {
      age += dt
      pose()
    },
    dispose: () => disposeTree(root),
  }
}

/**
 * "Look closer here": a small flat ring, in a blue that no goal uses. Thinner once it has been seen.
 * It has no pin and no sparkle, because some of these stand inside the mosque.
 */
export function createSpot({ colors = 'day', reducedMotion = false, seen = false }: Options & { seen?: boolean } = {}): { readonly root: Mesh; update(dt: number): void; dispose(): void } {
  const [ink, edge] = colors === 'night' ? [0x9fd0ff, 0x17213d] as const : [0x1f5f99, 0xffffff] as const
  const flat = new Flat(), inner = seen ? 0.41 : 0.33
  flat.rings([[inner - 0.03, rgba(edge, 0.9)], [inner, rgba(edge, 0.9)]], 32)
  flat.rings([[inner, rgba(ink, 1)], [0.45, rgba(ink, 1)]], 32)
  flat.rings([[0.45, rgba(edge, 0.9)], [0.48, rgba(edge, 0.9)]], 32)
  const root = flatMesh(flat, 0.022), material = root.material as MeshBasicMaterial
  let age = 0
  return {
    root,
    update(dt) {
      if (reducedMotion) return
      age += dt
      material.opacity = 0.8 + 0.2 * Math.cos(age * 1.8)
    },
    dispose: () => disposeTree(root),
  }
}

export interface GroundPath {
  readonly root: Mesh
  /** Waypoints to follow. A closed path carries on from its last point to its first. Empty hides it. */
  set(points: readonly Vec2[], closed?: boolean): void
  /** Shows the next 12 m from where the pilgrim is. */
  update(dt: number, pilgrim: Vec2): void
  dispose(): void
}

const GAP = 1.5, SHOWN = 8
const HALF = 0.3
/** Half an arrowhead's outline, as [sideways, forwards]; `grow` makes the edge behind it. */
const chevron = (grow: number): [number, number][] => [
  [0, 0.3 + grow * 1.5], [HALF + grow, 0 + grow * 0.2], [HALF + grow, -0.22 - grow], [0, 0.08 - grow * 1.5],
  [-HALF - grow, -0.22 - grow], [-HALF - grow, 0 + grow * 0.2],
]

/** Chevrons on the ground that lead along the waypoints. They stay in place and light up in turn. */
export function createGroundPath(options: Options = {}): GroundPath {
  const { guide, edge } = COLORS[options.colors ?? 'day']
  const outline = [...chevron(0.045), ...chevron(0)]
  const flat = new Flat()
  for (let i = 0; i < SHOWN; i++) {
    flat.fan(chevron(0.045), rgba(edge, 0))
    flat.fan(chevron(0), rgba(guide, 0))
  }
  const root = flatMesh(flat, 0.02)
  root.frustumCulled = false
  root.visible = false
  const spots = root.geometry.getAttribute('position'), colors = root.geometry.getAttribute('color')

  let line: Vec2[] = [], along: number[] = [], total = 0, loop = false, age = 0

  /** Metres along the path nearest to a position. */
  const nearest = (p: Vec2): number => {
    let best = Infinity, found = 0
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!, b = line[i]!, length = along[i]! - along[i - 1]!
      if (length === 0) continue
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / length ** 2))
      const far = Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z)
      if (far < best) {
        best = far
        found = along[i - 1]! + length * t
      }
    }
    return found
  }
  const pointAt = (metres: number): Vec2 & { fx: number; fz: number } => {
    let i = 1
    while (i < line.length - 1 && along[i]! < metres) i++
    const a = line[i - 1]!, b = line[i]!, length = along[i]! - along[i - 1]! || 1
    const fx = (b.x - a.x) / length, fz = (b.z - a.z) / length, t = metres - along[i - 1]!
    return { x: a.x + fx * t, z: a.z + fz * t, fx, fz }
  }

  return {
    root,
    set(points, closed = false) {
      line = closed && points.length > 2 ? [...points, points[0]!] : [...points]
      along = [0]
      for (let i = 1; i < line.length; i++) along.push(along[i - 1]! + Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z))
      total = along.at(-1) ?? 0
      loop = closed
      root.visible = total > 0.5
    },
    update(dt, pilgrim) {
      if (!root.visible) return
      if (!options.reducedMotion) age += dt
      const here = nearest(pilgrim)
      // Fixed places along the path, so the chevrons do not slide along with the pilgrim.
      const slots = Math.max(1, Math.floor(total / GAP)), gap = loop ? total / slots : GAP
      const first = Math.ceil((here + 0.8) / gap)
      for (let i = 0; i < SHOWN; i++) {
        const metres = (first + i) * gap
        const off = metres - here
        const shown = loop || metres <= total
        const p = pointAt(loop ? metres % total : Math.min(metres, total))
        const fade = shown ? Math.min(1, (off - 0.6) / 0.8, (SHOWN * GAP + 0.6 - off) / 3) : 0
        const wave = options.reducedMotion ? 1 : 0.7 + 0.3 * Math.max(0, Math.sin((first + i) * 1.1 - age * 4)) ** 2
        outline.forEach(([side, ahead], k) => {
          const v = i * outline.length + k
          const x = p.x + p.fx * ahead + p.fz * side, z = p.z + p.fz * ahead - p.fx * side
          spots.setXYZ(v, x, options.ground?.({ x, z }) ?? 0, z)
          colors.setW(v, Math.max(0, fade) * (k < 6 ? 0.85 : wave))
        })
      }
      spots.needsUpdate = colors.needsUpdate = true
    },
    dispose: () => disposeTree(root),
  }
}

/** A line to cross, such as the start of a circuit: a dark stripe with light edges. */
export function createStartLine(from: Vec2, to: Vec2, width = 0.3): { readonly root: Mesh; dispose(): void } {
  const dx = to.x - from.x, dz = to.z - from.z, length = Math.hypot(dx, dz) || 1
  const fx = dx / length, fz = dz / length
  const flat = new Flat()
  const stripe = (half: number, color: Rgba): void => flat.fan(
    [[from, half], [to, half], [to, -half], [from, -half]].map(([p, side]) => {
      const { x, z } = p as Vec2
      return [x + fz * (side as number), z - fx * (side as number)] as const
    }), color)
  stripe(width / 2 + 0.05, rgba(0xffffff, 0.9))
  stripe(width / 2, rgba(0x17213d, 0.95))
  const root = flatMesh(flat, 0.017)
  return { root, dispose: () => disposeTree(root) }
}
