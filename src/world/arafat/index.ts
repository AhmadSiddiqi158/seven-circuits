// Arafat as a 3D place: a wide pale plain under an open sky, at midday and as the sun goes down.
import { Color, ConeGeometry, Group, MeshBasicMaterial, PlaneGeometry, PointLight } from 'three'
import type { Place, PlaceModule, PlaceOptions, Vec2 } from '../../types.ts'
import { ACACIA, ROOF, addBus, addCrown, addPoles, addTrunk, campTent, roofSheet } from '../shared/camp.ts'
import { cutOut } from '../shared/cut-out.ts'
import { Batch, placed } from '../shared/kit.ts'
import { addGround, addHills, addRoad, edgeStones, gritTexture, noise, rock, rockTone, tint } from '../shared/land.ts'
import { dayAndNight, finish, groundShade, outdoors, type Outdoors } from '../shared/outdoors.ts'
import { addCarpet } from '../shared/props.ts'
import { addCover } from '../shared/see-through.ts'
import { block } from '../shared/shapes.ts'
import { addClouds, addLowSun } from '../shared/sky.ts'
import { standAside } from '../shared/stand-aside.ts'
import { seeded, signSheet } from '../shared/textures.ts'
import { addHill } from './hill.ts'
import { BOARDS, BUS, HILL, POLES, SHADES, TREES, map } from './map.ts'

/** Boards, poles and trunks, which dissolve when they stand between the camera and the pilgrim. */
const UPRIGHT = [
  ...BOARDS.map((x) => ({ x, z: 14, reach: 2.2, half: 1 })),
  ...SHADES.flatMap(([x, z]) => POLES.map(([dx, dz]) => ({ x: x + dx, z: z + dz, reach: 0.3, half: 0.1 }))),
  ...TREES.map(([x, z]) => ({ x, z, reach: 2.7, half: 0.3 })),
]
/** Everything else that stands up, which opens round the pilgrim. */
const SOLID = new Set(['things', 'metal', 'cloth', 'signs', 'hill', 'hill-rocks', 'edge-stones', 'far-trees', 'far-camps'])
const SAND = { pale: '#eadcc3', warm: '#dfc9a6', grit: '#ccb698', path: '#f2e8d4' }
const ROAD = { z: 33.1, width: 5.2 }
const SUNSET = { seconds: 75, turn: -0.25 }

function create({ quality, time, reducedMotion }: PlaceOptions): Place {
  const root = new Group()
  root.name = 'arafat'
  const parts = outdoors(root, { quality, time, reducedMotion }), { kit } = parts
  const player: Vec2 = { x: map.spawn.x, z: map.spawn.z }

  addLand(parts)
  addHill(parts)
  addBoards(parts)
  addPrayerRows(parts)
  addShades(parts, player)
  addTrees(parts, player)
  addBus(parts, BUS, 0, { body: '#f3efe6', band: '#2f7a6d' })
  addHorizon(parts)
  finish(parts, { wash: 0.12, ground: -0.02 })
  const evening = time === 'dusk' ? addEvening(parts, reducedMotion) : null
  if (time !== 'dusk') addClouds(kit, { seed: 5, count: 9, low: '#ffffff', high: '#ffffff', strength: 0.7, from: 0.12, to: 0.5 })

  standAside(root, new Set(['things', 'metal', 'signs']), UPRIGHT, player)
  const open = cutOut(root, (name) => SOLID.has(name))
  return {
    map, root,
    tall: [],                           // nothing pushes the camera about: what is in its way turns clear
    update(dt, at) {
      player.x = at.x
      player.z = at.z
      open(at)
      evening?.update(dt, at)
    },
    dispose: () => { evening?.dispose(); kit.dispose() },
  }
}

const near = (at: Vec2, a: Vec2, b: Vec2): number => {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z)
}
/** Ways worn pale by many feet: from the road through the signs, then to the prayer rows and the open plain. */
const WAYS = [[{ x: 1, z: 31 }, { x: 0, z: 12 }], [{ x: 0, z: 12 }, { x: -9, z: 4 }], [{ x: 0, z: 12 }, { x: 1, z: -14 }], [{ x: 1, z: -14 }, { x: 13, z: -20 }]] as const

/** Under the prayer rows and the shade roofs, where nothing may stick through the cloth. */
const onMats = (at: Vec2): boolean => (Math.abs(at.x + 12) < 6.6 && Math.abs(at.z) < 6.2)
  || SHADES.some(([x, z]) => Math.abs(at.x - x) < 3.2 && Math.abs(at.z - z) < 2.4)

function addLand(parts: Outdoors): void {
  const { kit, hour, fine, ground, things } = parts
  const pale = new Color(SAND.pale), warm = new Color(SAND.warm), grit = new Color(SAND.grit), path = new Color(SAND.path)
  const wide = noise(3), small = noise(14)
  addGround(kit, {
    hour, fine, across: 8.5, level: 44, roll: 1.6,
    map: gritTexture({ size: fine ? 1024 : 512, seed: 31, grains: 5200, stones: 420, largest: 7 }),
    colour(at, into) {
      const a = wide(at.x / 13, at.z / 13), b = small(at.x / 5, at.z / 5)
      into.copy(pale).lerp(warm, Math.max(0, Math.min(1, 0.4 + 0.65 * a)))
      into.lerp(grit, Math.max(0, b * 0.75 - 0.12))
      const worn = Math.min(...WAYS.map(([from, to]) => near(at, from, to))) + small(at.x / 2.5, at.z / 2.5) * 0.9
      return into.lerp(path, 0.8 * Math.max(0, 1 - worn / 3.4))
    },
  })
  addRoad(ground, things, ROAD.z, ROAD.width, map.bounds, { road: '#8d8a86', line: '#e9e4d8' })

  const random = seeded(8), stone = (seed: number, detail: number) => new Batch().add(rock(seed, { detail }), '#ffffff', { tone: rockTone })
  const edge = edgeStones(map.bounds, random, (at) => Math.abs(at.x) > 35 && Math.abs(at.z - ROAD.z) < ROAD.width / 2 + 0.6)
  tint(kit.instances(stone(4, 0), dayAndNight(hour, 0.1), edge, { name: 'edge-stones', receive: true }), ['#c9b28f', '#bda585', '#d6c3a2', '#b39c80'], random)
  // Loose stones, all low enough to step over.
  const loose = Array.from({ length: fine ? 190 : 110 }, () => {
    const size = 0.035 + random() ** 4 * 0.085, x = (random() - 0.5) * 74, z = (random() - 0.5) * 72
    return { x, z: Math.abs(z - ROAD.z) < 3 ? z - 7 : z, turn: random() * 6.28, scale: [size * 1.3, size * 0.8, size] as [number, number, number] }
  }).filter((s) => !onMats(s)).map(placed)
  tint(kit.instances(stone(6, 0), dayAndNight(hour, 0.1), loose, { name: 'loose-stones' }), ['#b8a282', '#a8937a', '#d8c8ab', '#94826d'], random)
  // Dry tufts of grass here and there.
  const tuft = new Batch()
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, lean = 0.12 + 0.3 * ((i * 7) % 5) / 5
    tuft.add(new ConeGeometry(0.02, 0.36, 3, 1, true).translate(0, 0.18, 0), i % 2 ? '#c2ac6a' : '#a39a5c', { at: placed({ turn: a, tilt: lean, x: Math.sin(a) * 0.05, z: Math.cos(a) * 0.05 }), tone: (p) => 0.7 + p.y })
  }
  const tufts = Array.from({ length: fine ? 72 : 40 }, () => {
    const a = random() * 6.28, r = 22 + random() * 34
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, turn: random() * 6.28, scale: 0.7 + random() * 0.9 }
  }).filter((s) => Math.abs(s.z - ROAD.z) > 3.4 && Math.hypot(s.x - HILL.x, s.z - HILL.z) > HILL.r && !onMats(s))
  kit.instances(tuft, dayAndNight(hour, 0.1), tufts.map(placed), { name: 'dry-grass' })
}

/** Yellow boards along the boundary of Arafat, the same on both sides. */
function addBoards({ kit, things, metal, ground, shade }: Outdoors): void {
  const z = 14, sheet = signSheet([{ text: 'Arafat', ink: '#2a2620' }]), words = new Batch(true)
  kit.own(sheet.texture)
  for (const x of BOARDS) {
    for (const side of [-1, 1]) {
      things.add(block(0.13, 3, 0.13), '#7e7a72', { at: { x: x + side * 0.82, z } })
      things.add(block(0.34, 0.14, 0.4), '#b9b0a0', { at: { x: x + side * 0.82, z } })
      words.add(sheet.plane(0, 3.7), '#ffffff', { at: { x, y: 2.1, z: z + side * 0.102, turn: side > 0 ? 0 : Math.PI } })
    }
    metal.add(block(2, 1.5, 0.16), '#a87f12', { at: { x, y: 1.36, z } })
    metal.add(block(1.88, 1.38, 0.19), '#f5bf1f', { at: { x, y: 1.42, z } })
    shade.fade([{ x: x - 0.95, z: z - 0.1 }, { x: x + 0.95, z: z - 0.1 }, { x: x + 0.95, z: z + 0.1 }, { x: x - 0.95, z: z + 0.1 }],
      [{ x: x - 1.5, z: z - 0.7 }, { x: x + 1.5, z: z - 0.7 }, { x: x + 1.5, z: z + 0.7 }, { x: x - 1.5, z: z + 0.7 }], 0.34)
  }
  // A painted line on the ground joins them, so the edge of Arafat is clear between the boards too.
  for (let x = -35; x < 35.5; x += 2) ground.add(new PlaneGeometry(1.3, 0.2).rotateX(-Math.PI / 2).translate(x, 0.012, z), '#e9b52a')
  kit.mesh(words, new MeshBasicMaterial({ map: sheet.texture, vertexColors: true, transparent: true, alphaTest: 0.05 }), { name: 'signs', order: 3 })
}

function addPrayerRows({ ground, fine }: Outdoors): void {
  const red = { field: '#a4484a', line: '#e6cfa2' }, green = { field: '#4f7b66', line: '#e6dcb4' }
  addCarpet(ground, 9, 3, red, placed({ x: -10, y: 0.02, z: 0 }))
  addCarpet(ground, 9, 2, green, placed({ x: -10, y: 0.02, z: -4 }))
  addCarpet(ground, 9, 2, green, placed({ x: -10, y: 0.02, z: 4 }))
  if (fine) addCarpet(ground, 4, 3, red, placed({ x: -16.4, y: 0.02, z: 0 }))
  // An arrow laid on the ground in front of the rows points to the qiblah.
  const lay = (w: number, d: number, x: number, z: number, turn = 0) =>
    ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), '#f6f1e4', { at: { x, y: 0.03, z, turn } })
  lay(0.26, 1.5, -10, -6.6)
  for (const side of [-1, 1]) lay(0.26, 0.95, -10 + side * 0.27, -7.3, side * Math.PI / 4)
}

function addShades({ kit, hour, things, ground, shade }: Outdoors, player: Vec2): void {
  const stripes = [['#f7f1e4', '#d9b779'], ['#f7f1e4', '#7ea392'], ['#f7f1e4', '#c98767'], ['#f7f1e4', '#d9b779']] as const
  SHADES.forEach(([x, z], i) => {
    const middle = { x, z }, sheet = new Batch()
    roofSheet(sheet, [...stripes[i]!], 8, placed(middle))
    addCover(kit, sheet.build(), dayAndNight(hour, 0.3, true), { ...middle, y: ROOF.height + 0.2, halfX: ROOF.width / 2, halfZ: ROOF.depth / 2 }, player, 'shade-roof')
    const poles = POLES.map(([dx, dz]) => ({ x: x + dx, z: z + dz }))
    addPoles(things, poles, middle)
    for (const p of poles) groundShade(shade, p, 0.1, 0.5)
    // Woven mats to sit on.
    for (const dx of [-1.35, 1.35]) {
      const at = placed({ x: x + dx, y: 0.02, z }), colour = [['#8c4f45', '#ddc79c'], ['#6f8ea3', '#e2d6b8'], ['#a08a58', '#e8dab4']][(i + (dx > 0 ? 1 : 0)) % 3]!
      const lay = (w: number, d: number, dz: number, y: number, c: string) => ground.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y, dz), c, { at })
      lay(2.4, 3.3, 0, 0, colour[1]!)
      lay(2.24, 3.1, 0, 0.012, colour[0]!)
      for (const dz of [-1.25, -1.05, 1.05, 1.25]) lay(2.24, 0.07, dz, 0.024, colour[1]!)
    }
  })
}

function addTrees(parts: Outdoors, player: Vec2): void {
  const { kit, hour, fine, things, shade } = parts
  TREES.forEach(([x, z, height], i) => {
    const at = placed({ x, z, turn: i * 1.9 }), crown = new Batch()
    addTrunk(things, 20 + i, height, ACACIA.bark, at)
    addCrown(crown, 20 + i, height, ACACIA, at)
    addCover(kit, crown.build(), dayAndNight(hour, 0.08), { x, z, y: height * 0.92, halfX: height * 0.5, halfZ: height * 0.5 }, player, 'tree-top')
    groundShade(shade, { x, z }, 0.2, height * 0.55, 0.26)
  })
  // Trees out on the plain, where nobody walks.
  const tree = new Batch(), random = seeded(12)
  addTrunk(tree, 3, 5, ACACIA.bark)
  addCrown(tree, 3, 5, ACACIA, undefined, true)
  const spots = Array.from({ length: fine ? 21 : 14 }, (_, i) => {
    const a = i * 2.4 + random() * 0.5, r = 43 + random() ** 1.3 * 62, s = 0.8 + random() * 0.5
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, y: -0.3, turn: random() * 6.28, scale: [s, s * (0.9 + random() * 0.25), s] as [number, number, number] }
  }).filter((s) => Math.abs(s.x) > 38.5 || (Math.abs(s.z) > 40 && Math.abs(s.z - ROAD.z) > 6))
  kit.instances(tree, dayAndNight(hour, 0.08), spots.map(placed), { name: 'far-trees' })
}

function addHorizon({ kit, hour, fine, far }: Outdoors): void {
  const steps = fine ? 110 : 64
  addHills(far, { radius: 150, height: 7, swing: 6.5, seed: 5, colour: '#b89a7a', steps })
  addHills(far, { radius: 210, height: 20, swing: 12, seed: 11, colour: '#b19a86', steps })
  // White camps on the plain, in straight rows as they stand on this day.
  const tent = new Batch(), random = seeded(40), spots = []
  campTent(tent, '#f1ece2', '#fbf8f1')
  for (const [cx, cz, columns, rows, turn] of [[-66, -18, 6, 9, 0.12], [-58, 42, 5, 5, -0.2], [70, 18, 6, 8, -0.08], [58, -62, 6, 4, 0.5], [-38, -82, 8, 4, -0.3], [6, 74, 12, 4, 0.05]] as const) {
    for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) {
      if (random() < 0.08) continue
      const dx = (c - (columns - 1) / 2) * 5.2, dz = (r - (rows - 1) / 2) * 5.6
      spots.push(placed({ x: cx + dx * Math.cos(turn) + dz * Math.sin(turn), y: -0.35, z: cz - dx * Math.sin(turn) + dz * Math.cos(turn), turn }))
    }
  }
  kit.instances(tent, dayAndNight(hour, 0.35), spots, { name: 'far-camps' })
}

/** The last light. The sun goes down slowly behind the hills, and is gone by the time the pilgrim leaves. */
function addEvening({ kit }: Outdoors, still: boolean): { update(dt: number, at: Vec2): void; dispose(): void } {
  const sun = addLowSun(kit, SUNSET.turn, 0.122, 0.005)
  addClouds(kit, { seed: 9, count: 10, low: '#ffb27c', high: '#c98aa0', strength: 0.6, from: 0.13, to: 0.62 })
  // Warm light from the low sun, on top of the light the renderer gives. It reaches the side people turn to the sky.
  const last = new PointLight('#ff9a50', 1, 0, 0)
  last.position.set(Math.sin(SUNSET.turn) * 120, 26, -Math.cos(SUNSET.turn) * 120)
  kit.root.add(last)
  let gone = 0, stood = false
  const show = () => {
    sun.set(1 - gone)
    last.intensity = 1.3 * (1 - gone) + 0.25
  }
  show()
  return {
    update(dt, at) {
      if (Math.hypot(at.x - map.zones.stand!.x, at.z - map.zones.stand!.z) < map.zones.stand!.r) stood = true
      const leaving = stood ? Math.min(1, Math.max(0, (at.z + 1) / 16)) : 0
      const next = Math.min(1, Math.max(gone + (still ? 0 : (dt / SUNSET.seconds) * 0.8), leaving))
      if (next === gone) return
      gone = next
      show()
    },
    dispose: () => last.dispose(),
  }
}

export const place: PlaceModule = { map, create }
