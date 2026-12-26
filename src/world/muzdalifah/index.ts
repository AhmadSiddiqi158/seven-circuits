// Muzdalifah as a 3D place: open, stony ground between dark hills, under the stars and at first light.
import { Color, Group, InstancedMesh, MeshBasicMaterial, PlaneGeometry, PointLight, type Matrix4 } from 'three'
import type { Place, PlaceModule, PlaceOptions, Vec2 } from '../../types.ts'
import { addBag, addBus, addMat } from '../shared/camp.ts'
import { cutOut } from '../shared/cut-out.ts'
import { Batch, placed } from '../shared/kit.ts'
import { addGround, addHills, addRoad, edgeStones, gritTexture, noise, rock, rockTone, tint } from '../shared/land.ts'
import { addHalos, dayAndNight, finish, groundShade, lampPool, outdoors, ringOf, type Outdoors } from '../shared/outdoors.ts'
import { addCarpet, addLampPost } from '../shared/props.ts'
import { SoftGround, within } from '../shared/shapes.ts'
import { addClouds, addStars } from '../shared/sky.ts'
import { standAside } from '../shared/stand-aside.ts'
import { seeded } from '../shared/textures.ts'
import { BAGS, BUS, LAMPS, PEBBLES, ROCKS, STONES, map } from './map.ts'

/** What the lamp posts are made of. */
const LAMP_PARTS = new Set(['metal', 'lamps', 'halos'])
/** Everything else that stands up, which opens round the pilgrim. */
const SOLID = new Set(['things', 'metal', 'cloth', 'lamps', 'rocks', 'edge-stones'])
const LAMP_HEIGHT = 4.2, LAMP_LIGHT = LAMP_HEIGHT + 0.4
const ROAD = { z: -23.3, width: 4.6 }
const REST = { x: -9, z: 0 }, PRAYER = { x: -6, z: 8 }, MASHAR = { x: -4, z: -13 }
/** Places kept free of loose stones: middle and half sizes. */
const CLEAR = [[PRAYER.x, PRAYER.z, 3.4, 2.6], [REST.x, REST.z, 3.7, 3.1], [MASHAR.x, MASHAR.z, 3.9, 3.6], [0, ROAD.z, 60, 2.6]] as const
const GROUND = { sand: '#bfad95', dark: '#a0917f', pale: '#d2c0a4' }

function create({ quality, time, reducedMotion }: PlaceOptions): Place {
  const root = new Group()
  root.name = 'muzdalifah'
  const parts = outdoors(root, { quality, time, reducedMotion }), { kit, hour } = parts, dark = time === 'night'

  addLand(parts)
  addStones(parts)
  const pebbles = addPebbles(parts)
  addLamps(parts)
  addCamp(parts)
  addBus(parts, BUS, Math.PI, { body: '#e9e6de', band: '#a3543f' })
  addHorizon(parts)
  finish(parts, { wash: 0.2, far: dark ? 0.02 : 0.12, ground: dark ? 0 : 0.1, shade: dark ? '#0c1022' : '#2a2018' })
  if (dark) addStars(kit, parts.fine ? 1500 : 800)
  else addClouds(kit, { seed: 19, count: 12, low: '#ffc3a6', high: '#e7b9cf', strength: 0.6, from: 0.1, to: 0.6 })
  const lamplight = addLamplight(parts, hour.lamps)
  const player: Vec2 = { x: map.spawn.x, z: map.spawn.z }
  standAside(root, LAMP_PARTS, LAMPS.map(([x, z]) => ({ x, z, reach: 0.7, half: 0.3 })), player)
  const open = cutOut(root, (name) => SOLID.has(name))

  return {
    map, root,
    tall: [],                           // nothing pushes the camera about: what is in its way turns clear
    update(_dt, at) {
      lamplight.follow(at)
      player.x = at.x
      player.z = at.z
      open(at)
    },
    setTaken: (zone) => pebbles.take(zone),
    dispose: () => { lamplight.dispose(); pebbles.dispose(); kit.dispose() },
  }
}

const isClear = (at: Vec2, room: number): boolean =>
  CLEAR.every(([x, z, w, d]) => Math.abs(at.x - x) > w + room || Math.abs(at.z - z) > d + room)
  && [...PEBBLES, ...STONES].every(([x, z]) => Math.hypot(at.x - x, at.z - z) > 0.62 + room)
  && LAMPS.every(([x, z]) => Math.hypot(at.x - x, at.z - z) > 0.5 + room)

function addLand({ kit, hour, fine, time, ground, things }: Outdoors): void {
  const sand = new Color(GROUND.sand), dark = new Color(GROUND.dark), pale = new Color(GROUND.pale), wide = noise(23), small = noise(29)
  addGround(kit, {
    hour, fine, across: 6.5, level: 32, roll: 2.4, glow: time === 'night' ? 0.02 : 0.14,
    map: gritTexture({ size: fine ? 1024 : 512, seed: 47, grains: 6000, stones: 1300, largest: 20, base: 200 }),
    colour(at, into) {
      into.copy(sand).lerp(dark, Math.max(0, Math.min(1, 0.35 + 0.7 * wide(at.x / 9, at.z / 9))))
      return into.lerp(pale, Math.max(0, small(at.x / 4, at.z / 4) * 0.8))
    },
  })
  addRoad(ground, things, ROAD.z, ROAD.width, map.bounds, { road: '#6f6e74', line: '#cfcabf' })
}

/** Stones of many sizes. Whatever is higher than a step has its own place in the map and stops people. */
function addStones({ kit, hour, fine, shade }: Outdoors): void {
  const random = seeded(52), greys = ['#8d8378', '#a5988a', '#776e68', '#b7a895', '#97806c', '#6d6a6c']
  const shape = (seed: number, detail: number, flat: number) => new Batch().add(rock(seed, { detail, flat, rough: 0.36 }), '#ffffff', { tone: rockTone })
  const material = () => dayAndNight(hour, 0.22)
  const scatter = (count: number, small: number, large: number, spread: number) => {
    const spots: Matrix4[] = []
    for (let i = 0; i < count * 3 && spots.length < count; i++) {
      // Two thirds lie in loose drifts, the rest anywhere.
      const drift = i % 3 ? Math.sin(i * 7.7) * 22 : null, angle = random() * 6.28, out = random() ** 0.6 * 5
      const at = drift === null ? { x: (random() - 0.5) * spread, z: (random() - 0.5) * spread }
        : { x: drift + Math.cos(angle) * out, z: Math.cos(i * 4.1) * 22 + Math.sin(angle) * out }
      const size = small + random() ** 3 * (large - small)
      if (isClear(at, size)) spots.push(placed({ ...at, turn: random() * 6.28, scale: [size * (1 + random() * 0.5), size * (0.7 + random() * 0.4), size] }))
    }
    return spots
  }
  const share = fine ? 1 : 0.45
  tint(kit.instances(shape(2, 0, 0.7), material(), scatter(620 * share, 0.02, 0.06, 52), { name: 'gravel' }), greys, random)
  tint(kit.instances(shape(5, 0, 0.6), material(), scatter(240 * share, 0.05, 0.11, 52), { name: 'small-stones', receive: true }), greys, random)
  tint(kit.instances(shape(9, 0, 0.75), material(), edgeStones(map.bounds, random, (at) => Math.abs(at.x) > 24 && Math.abs(at.z - ROAD.z) < ROAD.width / 2 + 0.5), { name: 'edge-stones', receive: true }), greys, random)

  // The large stones among the pebbles, and rocks to walk round. Their radius is the one in the map.
  const large = [...STONES.map(([x, z]) => ({ x, z, r: 0.35 })), ...ROCKS.map(([x, z, r]) => ({ x, z, r }))]
  tint(kit.instances(shape(13, 1, 0.85), material(), large.map(({ x, z, r }, i) => placed({ x, z, turn: i * 2.1, scale: [r * 1.12, r * (i < STONES.length ? 1.05 : 0.95), r * 1.02] })), { name: 'rocks', cast: true, receive: true }), ['#a79a8c', '#94897e', '#b3a48f'], random)
  for (const { x, z, r } of large) groundShade(shade, { x, z }, r * 0.75, r * 1.7, 0.5)
}

/** Small stones to pick up, drawn larger than life, each in a soft ring of light. */
function addPebbles({ kit, hour, time }: Outdoors): { take(zone: string): void; dispose(): void } {
  const random = seeded(71)
  const stone = new Batch().add(rock(3, { rough: 0.16, flat: 0.78, sink: 0.25 }), '#ffffff', { tone: rockTone, smooth: true })
  const spots = PEBBLES.map(([x, z]) => placed({ x, y: 0.005, z, turn: random() * 6.28, scale: [0.075, 0.07, 0.06] }))
  const stones = kit.instances(stone, dayAndNight(hour, 0.5), spots, { name: 'pebbles', cast: true })
  tint(stones, ['#efe4d2', '#e0cdb4', '#d9d4cc', '#e8cfae'], random)
  let rings: InstancedMesh | null = null
  if (time === 'night') {
    const soft = new SoftGround(), centre = { x: 0, z: 0 }
    soft.fade(ringOf(centre, 0.27), ringOf(centre, 0.52), 0.85, [1, 0.88, 0.62])
    soft.fade(ringOf(centre, 0.27), ringOf(centre, 0.1), 0.6, [1, 0.88, 0.62])
    rings = new InstancedMesh(kit.own(soft.build()), kit.own(new MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    })), PEBBLES.length)
    PEBBLES.forEach(([x, z], i) => rings!.setMatrixAt(i, placed({ x, y: 0.05, z })))
    rings.name = 'pebble-rings'
    rings.renderOrder = 3
    kit.root.add(rings)
  }
  return {
    take(zone) {
      const i = Number(/^pebble(\d+)$/.exec(zone)?.[1] ?? 0) - 1, spot = PEBBLES[i]
      if (!spot) return
      const gone = placed({ x: spot[0], y: -1, z: spot[1], scale: 0 })
      for (const mesh of [stones, rings]) {
        mesh?.setMatrixAt(i, gone)
        if (mesh) mesh.instanceMatrix.needsUpdate = true
      }
    },
    dispose: () => { rings?.dispose() },
  }
}

function addLamps({ kit, hour, metal, lamps, glow, shade }: Outdoors): void {
  for (const [x, z] of LAMPS) {
    addLampPost(metal, lamps, { x, z }, LAMP_HEIGHT, { post: '#75706a', glass: '#ffffff' })
    groundShade(shade, { x, z }, 0.22, 0.8, 0.4)
    lampPool(glow, { x, z }, 8.5, 0.54 * hour.lamps)
  }
  addHalos(kit, LAMPS.map(([x, z]) => ({ x, y: LAMP_LIGHT, z })), 5, '#ffb768', 0.9 * hour.lamps)
}

/** One real lamp light, always at the lamp nearest to the pilgrim, so people and stones there are lit warmly. */
function addLamplight({ kit }: Outdoors, strength: number): { follow(at: Vec2): void; dispose(): void } {
  const light = new PointLight('#ffb566', 0, 13, 1.1)
  kit.root.add(light)
  return {
    follow(at) {
      const [first, second] = LAMPS.map(([x, z]) => ({ x, z, far: Math.hypot(x - at.x, z - at.z) })).sort((a, b) => a.far - b.far)
      light.position.set(first!.x, LAMP_LIGHT - 0.5, first!.z)
      // Fully out where the next lamp takes over, so nothing jumps.
      const near = Math.max(0, 1 - first!.far / 15), lead = Math.min(1, (second!.far - first!.far) / 4)
      light.intensity = 17 * strength * Math.min(1, near * 2.2) * lead
    },
    dispose: () => light.dispose(),
  }
}

function addCamp({ ground, things, shade }: Outdoors): void {
  addCarpet(ground, 7, 3, { field: '#96494c', line: '#dcc294' }, placed({ ...PRAYER, y: 0.02 }))
  const sheet = (at: Matrix4, w: number, d: number, field: string, line: string) => {
    const lay = (sx: number, sz: number, z: number, y: number, colour: string) => ground.add(new PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(0, y, z), colour, { at })
    lay(w, d, 0, 0, line)
    lay(w - 0.16, d - 0.16, 0, 0.012, field)
    for (const side of [-1, 1]) for (const inset of [0.28, 0.46]) lay(w - 0.16, 0.07, side * (d / 2 - inset), 0.024, line)
  }
  const colours = [
    { mat: '#4f7387', edge: '#d9cdb2', blanket: '#a4584a' }, { mat: '#8b5a4a', edge: '#e0cfa8', blanket: '#56708a' },
    { mat: '#64795a', edge: '#ddd2b2', blanket: '#c09355' }, { mat: '#75607c', edge: '#dccfb6', blanket: '#5f7f72' },
  ]
  const group = (x: number, z: number, turn: number, count: number, first: number, field: string, mine = -1) => {
    const at = placed({ x, z, turn, y: 0.02 }), step = 1.32
    sheet(at, 3.1, count * step + 0.5, field, '#cdbd98')
    for (let i = 0; i < count; i++) {
      const skew = i === mine ? 0 : 0.06 * Math.sin(i * 5 + first)
      addMat(ground, things, within(at, { x: i === mine ? 0 : skew * 2, z: (i - (count - 1) / 2) * step, y: 0.03, turn: skew }), colours[(first + i) % colours.length]!)
    }
  }
  // The pilgrim's own mat is the middle one of three. Its pillow is on the right, for lying on the right side towards the qiblah.
  group(REST.x, REST.z, Math.PI, 3, 0, '#5c5f78', 1)
  group(-18.8, 2.8, 0.35, 3, 2, '#6d5a55')
  group(17.6, 12.8, -0.5, 3, 1, '#566a66')
  group(7.4, 17.2, 1.45, 2, 3, '#6b5f74')
  BAGS.forEach(([x, z], i) => {
    addBag(things, placed({ x, z, turn: i * 1.7 }), ['#7c4b3c', '#3f5d6e', '#6a6f45', '#80613f', '#5a4a6b'][i]!)
    groundShade(shade, { x, z }, 0.15, 0.55, 0.4)
  })
  // The standing place: a pale paved square with a carpet, in the light of its own lamp.
  const spot = placed({ ...MASHAR, y: 0.004 }), step = 1.18
  for (let c = 0; c < 6; c++) for (let r = 0; r < 5; r++) {
    ground.add(new PlaneGeometry(step - 0.06, step - 0.06).rotateX(-Math.PI / 2), (c + r) % 2 ? '#bfb3a2' : '#cbbfac', { at: within(spot, { x: (c - 2.5) * step, z: (r - 2) * step - 0.2 }) })
  }
  addCarpet(ground, 5, 2, { field: '#3f7565', line: '#e2d2a0' }, placed({ ...MASHAR, y: 0.02 }))
}

function addHorizon({ fine, time, far, lamps }: Outdoors): void {
  const steps = fine ? 110 : 64, night = time === 'night'
  addHills(far, { radius: 92, height: 5.5, swing: 4.5, seed: 9, colour: night ? '#3f3c44' : '#9a8674', steps })
  addHills(far, { radius: 150, height: 15, swing: 9, seed: 15, colour: night ? '#383a4a' : '#93827a', steps })
  if (!night) return
  // A few far-off camp lights at the foot of the hills.
  const random = seeded(90)
  for (let i = 0; i < 46; i++) {
    const a = Math.floor(random() * 9) * 0.7 + random() * 0.32, r = 58 + random() * 12, size = 0.12 + random() * 0.14
    lamps.add(new PlaneGeometry(size, size * 1.2), new Color(random() > 0.3 ? '#ffc47c' : '#ffe6c4').multiplyScalar(0.7 + 0.3 * random()),
      { at: { x: Math.sin(a) * r, y: 1 + random() * 1.1, z: -Math.cos(a) * r, turn: -a } })
  }
}

export const place: PlaceModule = { map, create }
