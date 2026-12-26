// The Kaaba, the Hijr and Maqam Ibrahim. Plain forms only: no lettering, nothing depicted, nothing that moves.
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, MeshStandardMaterial, PlaneGeometry,
  Shape, SphereGeometry, TorusGeometry, type ColorRepresentation, type Vector3,
} from 'three'
import { Batch, glowInOwnColour, placed } from '../shared/kit.ts'
import { addRopePosts } from '../shared/props.ts'
import { addDome, block, roundedOutline } from '../shared/shapes.ts'
import { BLACK_STONE, DOOR, HIJR, KAABA, MAQAM, at } from './layout.ts'
import { COLOURS, type Parts } from './parts.ts'

const { halfX, halfZ, height, baseHeight, baseOut } = KAABA

/** How far the cloth stands out at a point along a wall. It hangs still, and lies flat at the corners. */
const fold = (along: number, half: number): number => {
  const edge = Math.min(1, (half - Math.abs(along)) / 0.5)
  return edge * (Math.sin(along * 5.1) * 0.5 + Math.sin(along * 8.3 + 1.3) * 0.32 + Math.sin(along * 2.2 + 0.4) * 0.28)
}

/** Never behind the wall, and exactly on it at the corners, so the four sides meet. */
const hung = (along: number, half: number): number =>
  Math.min(1, (half - Math.abs(along)) / 0.5) + fold(along, half)

/** The cloth between two heights, on all four walls. `out` lifts it off the wall, `depth` is the size of the folds. */
function clothBand(batch: Batch, bottom: number, top: number, out: number, depth: number, colour: ColorRepresentation, columns: number, rows: number, sheen: number): void {
  for (const wall of [0, 1, 2, 3]) {
    const alongX = wall % 2 === 0
    const half = (alongX ? halfX : halfZ) + out, away = (alongX ? halfZ : halfX) + out
    const shape = new PlaneGeometry(half * 2, top - bottom, columns, rows).translate(0, (top + bottom) / 2, away)
    const p = shape.getAttribute('position')
    const hang = (y: number) => 1 - 0.55 * (y / height)
    for (let i = 0; i < p.count; i++) p.setZ(i, away + hung(p.getX(i), half) * depth * hang(p.getY(i)))
    batch.add(shape, colour, {
      at: { turn: (wall * Math.PI) / 2 },
      // Folds catch a little light on their crests, and the cloth is darker towards the ground.
      tone: (v: Vector3) => (1 + sheen * fold(v.x, half)) * (0.82 + 0.3 * Math.min(1, v.y / height)),
      smooth: true,
    })
  }
}

export function addKaaba(parts: Parts): void {
  const { kit, hour, fine, solid, metal, shade } = parts
  const columns = fine ? 56 : 32

  const cloth = new Batch()
  clothBand(cloth, baseHeight, height, 0, 0.07, parts.cloth, columns, 3, 0.6)
  solid.add(new PlaneGeometry(halfX * 2 - 0.5, halfZ * 2 - 0.5).rotateX(-Math.PI / 2).translate(0, height - 0.35, 0), '#cfc6b6')
  // The rim: the cloth goes over the low wall round the roof.
  for (const [w, d, x, z] of [
    [halfX * 2 + 0.1, 0.32, 0, halfZ - 0.12], [halfX * 2 + 0.1, 0.32, 0, 0.12 - halfZ],
    [0.32, halfZ * 2 + 0.1, halfX - 0.12, 0], [0.32, halfZ * 2 + 0.1, 0.12 - halfX, 0],
  ] as const) cloth.add(block(w, 0.4, d), parts.cloth, { at: { x, y: height - 0.36, z } })
  kit.mesh(cloth, glowInOwnColour(new MeshStandardMaterial({
    vertexColors: true, roughness: 0.7, metalness: 0, emissive: '#ffffff', emissiveIntensity: 0.55 + hour.lamps * 0.25,
  })), { name: 'kaaba-cloth', cast: true, receive: true })

  // Gold band, 1 m deep at two thirds of the height, with a narrow plain border above and below.
  const middle = (height * 2) / 3
  clothBand(metal, middle - 0.5, middle + 0.5, 0.035, 0.07, COLOURS.gold, columns, 1, 0.16)
  for (const y of [middle - 0.72, middle + 0.62]) clothBand(metal, y, y + 0.1, 0.035, 0.07, COLOURS.goldDeep, columns, 1, 0.12)

  // Sloping stone base.
  for (const [half, away, turn] of [[halfX, halfZ, 0], [halfZ, halfX, 1], [halfX, halfZ, 2], [halfZ, halfX, 3]] as const) {
    const o = baseOut, y = baseHeight
    const face = [
      -half - o, 0, away + o, half + o, 0, away + o, half + 0.1, y, away + 0.1,
      -half - o, 0, away + o, half + 0.1, y, away + 0.1, -half - 0.1, y, away + 0.1,
      -half - 0.1, y, away + 0.1, half + 0.1, y, away + 0.1, half, y, away - 0.2,
      -half - 0.1, y, away + 0.1, half, y, away - 0.2, -half, y, away - 0.2,
    ]
    solid.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(face), 3)), COLOURS.marbleTrim,
      { at: { turn: (turn * Math.PI) / 2 } })
  }

  addDoor(parts)
  addBlackStone(parts)

  // Yemeni Corner: bare pale stone up both sides of the corner.
  for (let i = 0; i < 5; i++) {
    solid.add(block(0.66, 0.62, 0.66), i % 2 ? '#d5cab7' : '#c9bda8', { at: { x: -halfX + 0.23, y: baseHeight + i * 0.64, z: halfZ - 0.23 } })
  }

  const foot = (out: number, spread = 0) => roundedOutline(halfX + out, halfZ + out, 0.01 + spread)
  shade.fade(foot(baseOut), foot(baseOut, 3.2), 0.42)
}

function addDoor({ metal, fine }: Parts): void {
  const face = { x: halfX + 0.1, z: DOOR.z, turn: Math.PI / 2 }
  const middle = DOOR.bottom + DOOR.height / 2
  const put = (w: number, h: number, d: number, x: number, y: number, colour: ColorRepresentation) =>
    metal.add(block(w, h, d).translate(x, y - h / 2, 0), colour, { at: face })
  put(DOOR.width + 0.5, DOOR.height + 0.5, 0.2, 0, middle, COLOURS.goldDeep)
  put(DOOR.width + 0.2, DOOR.height + 0.2, 0.32, 0, middle, COLOURS.gold)
  for (const side of [-1, 1]) {
    put(DOOR.width / 2 - 0.05, DOOR.height, 0.38, side * (DOOR.width / 4), middle, '#e3bd52')
    if (!fine) continue
    for (const [y, h] of [[-0.95, 0.8], [0, 0.8], [0.95, 0.8]] as const) {
      put(0.7, h, 0.42, side * (DOOR.width / 4), middle + y, COLOURS.goldDeep)
      put(0.58, h - 0.12, 0.46, side * (DOOR.width / 4), middle + y, COLOURS.gold)
    }
  }
}

/** The Black Stone: a dark oval in a plain silver frame, at the corner where every circuit begins and ends. */
function addBlackStone({ metal, solid }: Parts): void {
  const out = Math.SQRT1_2, turn = Math.PI / 4
  const put = (away: number, y: number) => ({ at: { x: BLACK_STONE.x + away * out, y, z: BLACK_STONE.z + away * out, turn } })
  // Bare stone under the lifted cloth, up both sides of the corner.
  for (let i = 0; i < 3; i++) {
    solid.add(block(0.96, 0.63, 0.96), i % 2 ? '#d5cab7' : '#c9bda8', { at: { x: halfX - 0.38, y: baseHeight + i * 0.65, z: halfZ - 0.38 } })
  }
  // A rounded silver frame that hugs the corner, with the dark stone sunk in its front.
  metal.add(new SphereGeometry(0.4, 24, 16).scale(1, 1.3, 1), COLOURS.silver, put(-0.14, BLACK_STONE.y))
  metal.add(new TorusGeometry(0.215, 0.035, 6, 24).scale(1, 1.3, 1), '#c3cad1', put(0.19, BLACK_STONE.y))
  metal.add(new SphereGeometry(0.215, 16, 8).scale(1, 1.3, 0.3), '#141013', put(0.2, BLACK_STONE.y))
}

export function addHijr({ solid, metal, ground, fine, shade, stone }: Parts): void {
  const segments = fine ? 40 : 20
  const ring = (outer: number, inner: number, high: number) => {
    const shape = new Shape()
    shape.absarc(0, 0, outer, 0, Math.PI, false)
    shape.absarc(0, 0, inner, Math.PI, 0, true)
    return new ExtrudeGeometry(shape, { depth: high, bevelEnabled: false, curveSegments: segments }).rotateX(-Math.PI / 2)
  }
  const { outer, thick, z, height: wall } = HIJR, inner = outer - thick
  solid.add(ring(outer, inner, 0.18), COLOURS.marbleDeep, { at: { z } })
  solid.add(ring(outer - 0.1, inner + 0.1, wall - 0.36), COLOURS.marble, { at: { z, y: 0.18 } })
  solid.add(ring(outer, inner, 0.18), COLOURS.marbleTrim, { at: { z, y: wall - 0.18 } })
  // Shallow panels round the outside.
  const panels = 13
  for (let i = 0; i < panels; i++) {
    const angle = ((i + 0.5) / panels) * Math.PI, spot = at(angle, outer - 0.1)
    solid.add(block(1, 0.62, 0.06), COLOURS.marbleDeep, { at: { x: spot.x, z: spot.z + z, y: 0.34, turn: angle + Math.PI / 2 } })
    solid.add(block(0.88, 0.5, 0.09), '#e9e1d3', { at: { x: spot.x, z: spot.z + z, y: 0.4, turn: angle + Math.PI / 2 } })
  }
  // The floor inside, in a quieter stone.
  const inside = new Shape()
  inside.absarc(0, 0, inner + 0.1, 0, Math.PI, false)
  inside.lineTo(-inner - 0.1, z + halfZ)
  inside.lineTo(inner + 0.1, z + halfZ)
  ground.add(new ExtrudeGeometry(inside, { depth: 0.012, bevelEnabled: false, curveSegments: segments }).rotateX(-Math.PI / 2), '#dcd8cc', { at: { z } })

  for (const side of [-1, 1]) {
    const x = side * (outer - thick / 2)
    addRopePosts(metal, stone, [{ x, z: z + 0.12 }, { x, z: z + 1 }, { x, z: -halfZ - baseOut - 0.2 }], { post: COLOURS.brass, rope: COLOURS.rope })
  }
  // Shade along the wall. Past its ends it narrows to nothing beside the Kaaba.
  const half = (r: number, end: number) => [{ x: end, z: z + 1.5 }, ...Array.from({ length: 33 }, (_, i) => {
    const p = at((i / 32) * Math.PI, r)
    return { x: p.x, z: p.z + z }
  }), { x: -end, z: z + 1.5 }]
  shade.fade(half(outer, outer), half(outer + 1.6, outer), 0.3, undefined, false)
  shade.fade(half(inner, inner), half(inner - 1.5, inner), 0.32, undefined, false)
}

export function addMaqam({ kit, hour, solid, metal, shade }: Parts): void {
  const { x, z, width } = MAQAM, r = width / 2, sides = 8, spin = Math.PI / 8
  const put = (y: number) => ({ at: { x, y, z, turn: spin } })
  const drum = (top: number, bottom: number, high: number) => new CylinderGeometry(top, bottom, high, sides).translate(0, high / 2, 0)
  solid.add(drum(r + 0.28, r + 0.32, 0.3), COLOURS.marbleDeep, put(0))
  solid.add(drum(r + 0.12, r + 0.16, 0.42), COLOURS.marble, put(0.3))
  metal.add(drum(r + 0.1, r + 0.1, 0.1), COLOURS.gold, put(0.72))
  // Inside: a plain stone and nothing else.
  solid.add(block(0.46, 0.34, 0.46), '#b9ae9b', { at: { x, y: 0.82, z } })
  const glassTop = 2.3
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2
    metal.add(new CylinderGeometry(0.03, 0.03, glassTop - 0.8, 5, 1, true).translate(0, (glassTop + 0.8) / 2, 0), COLOURS.gold,
      { at: { x: x + Math.cos(a + spin) * r, z: z + Math.sin(a + spin) * r } })
  }
  for (const y of [1.28, 1.8]) {
    metal.add(new TorusGeometry(r, 0.018, 4, sides).rotateX(Math.PI / 2), COLOURS.gold, { at: { x, y, z, turn: spin } })
  }
  metal.add(drum(r + 0.08, r + 0.12, 0.16), COLOURS.gold, put(glassTop))
  addDome(metal, r * 0.92, { drum: COLOURS.goldDeep, dome: COLOURS.gold, tip: COLOURS.gold }, 12, placed({ x, y: glassTop + 0.14, z }))
  const glass = new CylinderGeometry(r - 0.02, r - 0.02, glassTop - 0.8, sides, 1, true).rotateY(spin).translate(x, (glassTop + 0.8) / 2, z)
  kit.mesh(glass, new MeshStandardMaterial({
    color: '#d9f0ee', transparent: true, opacity: 0.26, roughness: 0.12, depthWrite: false,
    emissive: '#fff1c9', emissiveIntensity: hour.lamps * 0.35,
  }), { name: 'maqam-glass', order: 4 })
  shade.fade(roundedOutline(0, 0, r + 0.3, 4, { x, z }), roundedOutline(0, 0, r + 1.5, 4, { x, z }), 0.36)
}
