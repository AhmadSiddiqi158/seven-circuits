// Small objects that several places share. Each one is added to batches, so it costs no draw call of its own.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, OctahedronGeometry, PlaneGeometry, type ColorRepresentation, type Matrix4,
} from 'three'
import type { Vec2 } from '../../types.ts'
import type { Batch } from './kit.ts'
import { block, within } from './shapes.ts'

/** Posts with a sagging rope between them, to close a gap people must not walk through. */
export function addRopePosts(posts: Batch, ropes: Batch, spots: Vec2[], colours: { post: ColorRepresentation; rope: ColorRepresentation }): void {
  const height = 1.05, sag = 0.22, parts = 5
  for (const s of spots) {
    posts.add(new CylinderGeometry(0.2, 0.24, 0.07, 10).translate(0, 0.035, 0), colours.post, { at: { ...s } })
    posts.add(new CylinderGeometry(0.045, 0.045, height, 6, 1, true).translate(0, height / 2, 0), colours.post, { at: { ...s } })
    posts.add(new OctahedronGeometry(0.1, 1).translate(0, height + 0.05, 0), colours.post, { at: { ...s } })
  }
  for (let i = 0; i + 1 < spots.length; i++) {
    const a = spots[i]!, b = spots[i + 1]!
    const point = (t: number) => ({
      x: a.x + (b.x - a.x) * t, y: height - 0.06 - sag * 4 * t * (1 - t), z: a.z + (b.z - a.z) * t,
    })
    for (let p = 0; p < parts; p++) {
      const from = point(p / parts), to = point((p + 1) / parts)
      const flat = Math.hypot(to.x - from.x, to.z - from.z), rise = to.y - from.y
      const length = Math.hypot(flat, rise) + 0.03
      ropes.add(new BoxGeometry(0.07, 0.07, length), colours.rope, {
        at: {
          x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2,
          turn: Math.atan2(to.x - from.x, to.z - from.z), tilt: -Math.atan2(rise, flat),
        },
      })
    }
  }
}

/** A lantern: glass between two dark caps. Its middle is at the given point. */
export function addLantern(frame: Batch, glass: Batch, size: number, colours: { frame: ColorRepresentation; glass: ColorRepresentation }, at?: Matrix4, sides = 6): void {
  glass.add(new CylinderGeometry(size * 0.34, size * 0.24, size, sides, 1, true), colours.glass, { at })
  frame.add(new ConeGeometry(size * 0.46, size * 0.45, sides).translate(0, size * 0.72, 0), colours.frame, { at })
  frame.add(new ConeGeometry(size * 0.28, size * 0.24, sides, 1, true).rotateX(Math.PI).translate(0, -size * 0.6, 0), colours.frame, { at })
}

export function addLampPost(posts: Batch, glass: Batch, spot: Vec2, height: number, colours: { post: ColorRepresentation; glass: ColorRepresentation }): void {
  posts.add(block(0.5, 0.5, 0.5), colours.post, { at: { ...spot } })
  posts.add(new CylinderGeometry(0.07, 0.11, height - 0.5, 6, 1, true).translate(0, (height + 0.5) / 2, 0), colours.post, { at: { ...spot } })
  addLantern(posts, glass, 0.8, { frame: colours.post, glass: colours.glass }, within(undefined, { ...spot, y: height + 0.4 }))
}

/** A date palm with drooping leaves. */
export function addPalm(batch: Batch, spot: Vec2, height: number, turn = 0): void {
  const rings = 5, lean = height * 0.05
  for (let i = 0; i < rings; i++) {
    const h = height / rings
    batch.add(new CylinderGeometry(0.17, 0.25, h, 6, 1, true).translate(0, h / 2, 0), i % 2 ? '#8d7355' : '#9b8061',
      { at: { x: spot.x + lean * (i / rings) ** 2, y: h * i, z: spot.z } })
  }
  const leaves = 11
  for (let i = 0; i < leaves; i++) {
    const length = height * (i % 2 ? 0.42 : 0.5), drop = i % 2 ? 0.75 : 0.35
    const spine: [number, number][] = [[0, 0], [0.35, 0.2], [0.7, 0.06], [1, -drop]]
    const points: number[] = []
    for (let s = 0; s + 1 < spine.length; s++) {
      const [x0, y0] = spine[s]!, [x1, y1] = spine[s + 1]!
      const w0 = 0.34 * Math.sin(Math.PI * (0.12 + 0.88 * x0)), w1 = 0.34 * Math.sin(Math.PI * (0.12 + 0.88 * x1))
      const a = [x0 * length, y0 * length * 0.5, 0], b = [x1 * length, y1 * length * 0.5, 0]
      for (const side of [1, -1]) {
        const c = [b[0]!, b[1]! - 0.16, w1 * side], d = [a[0]!, a[1]! - 0.16, w0 * side]
        // Both faces, so a leaf shows from below as well.
        points.push(...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c)
      }
    }
    const leaf = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
    batch.add(leaf, i % 2 ? '#4f7a4a' : '#5f8c53', { at: { x: spot.x + lean, y: height, z: spot.z, turn: turn + (i / leaves) * Math.PI * 2 } })
  }
}

/** Rows of prayer places woven in one carpet, lying on the ground with its front edge towards -z. */
export function addCarpet(batch: Batch, columns: number, rows: number, colours: { field: ColorRepresentation; line: ColorRepresentation }, at?: Matrix4): void {
  const width = 0.8, length = 1.35, w = columns * width, l = rows * length
  const lay = (sizeX: number, sizeZ: number, x: number, z: number, y: number, colour: ColorRepresentation) =>
    batch.add(new PlaneGeometry(sizeX, sizeZ).rotateX(-Math.PI / 2).translate(x, y, z), colour, { at })
  // The layers are far enough apart not to flicker when seen from high above.
  lay(w + 0.3, l + 0.3, 0, 0, 0, colours.line)
  lay(w + 0.14, l + 0.14, 0, 0, 0.015, colours.field)
  for (let c = 1; c < columns; c++) lay(0.04, l, c * width - w / 2, 0, 0.03, colours.line)
  for (let r = 0; r < rows; r++) lay(w, 0.1, 0, r * length - l / 2 + 0.12, 0.03, colours.line)
}
