// The miqat: a stop in the desert where pilgrims wash, change and enter ihram before they cross the line.
import { Color, Group, MeshBasicMaterial, type Mesh } from 'three'
import type { Collider, Place, PlaceModule, PlaceOptions, Vec2 } from '../../types.ts'
import { castSegment } from '../../engine/collision.ts'
import { addBus } from '../shared/camp.ts'
import { buildingStone } from '../haram/parts.ts'
import { cutOut } from '../shared/cut-out.ts'
import { Batch, placed } from '../shared/kit.ts'
import { addGround, addHills, gritTexture, noise, rock, rockTone, edgeStones, tint } from '../shared/land.ts'
import { dayAndNight, finish, groundShade, outdoors, type Outdoors } from '../shared/outdoors.ts'
import { addPalm } from '../shared/props.ts'
import { addCover } from '../shared/see-through.ts'
import { standAside } from '../shared/stand-aside.ts'
import { seeded, signSheet } from '../shared/textures.ts'
import { addChangingRoom, addLine, addWashingPlace, shadeCloth, SHADE } from './buildings.ts'
import { BUS, HUT, LINE, PALMS, map } from './map.ts'
import { addBags, addLamps, addPrayerPlace, addRoads, onRoad } from './road.ts'

export type Signs = { sheet: ReturnType<typeof signSheet>; batch: Batch }
const IN_THE_WAY = new Set(['things', 'metal', 'signs', 'lamps', 'edge-stones'])
type Big = Outdoors & { signs: Signs; block: Collider[] }

function create(options: PlaceOptions): Place {
  const root = new Group()
  root.name = 'miqat'
  const o = outdoors(root, options), { kit, hour } = o
  const board = { ink: '#f7fbf9', board: '#1e5a4a', edge: '#d8ae3c' }
  const sheet = signSheet([{ text: 'Miqat', ...board }, { text: 'Changing room', ...board }, { text: 'Washing place', ...board }, { text: 'Makkah', ink: '#ffe9b0', board: '#20282f' }])
  kit.own(sheet.texture)
  const signs: Signs = { sheet, batch: new Batch(true) }
  // The changing room and the bus are too big to see past, so each is taken away while it hides the pilgrim.
  const [hut, bus] = [HUT, BUS].map(({ x, z }) => ({
    ...outdoors(new Group(), options), signs: { sheet, batch: new Batch(true) } as Signs,
    block: map.colliders.filter((c) => c.shape === 'box' && c.x === x && c.z === z),
  })) as [Big, Big]

  addLand(o)
  addRoads(o)
  addPrayerPlace(o)
  addLamps(o)
  addWashingPlace(o, signs)
  addChangingRoom(hut, hut.signs)
  addLine(o, signs)
  addBus(bus, BUS, Math.PI, { body: '#f4f1e8', band: '#2f7f73' })
  // The bus shows where it is going, on the side people come from and in front.
  bus.signs.batch.add(sheet.plane(3, 1.5), '#ffffff', { at: { x: 1.2, y: 2.72, z: BUS.z + 1.29 } })
  addBags(bus)
  PALMS.forEach(([x, z], i) => {
    addPalm(o.things, { x, z }, 7.6 + (i % 3) * 0.7, i * 1.3)
    groundShade(o.shade, { x, z }, 0.2, 1.3, 0.4)
  })

  // The shade turns thin when it is between the camera and the pilgrim.
  const player: Vec2 = { x: map.spawn.x, z: map.spawn.z }
  const cloth = new Batch()
  shadeCloth(cloth)
  addCover(kit, cloth.build(), dayAndNight(hour, 0.35, true), { x: SHADE.x, z: SHADE.z, y: SHADE.y, halfX: SHADE.halfX, halfZ: SHADE.halfZ }, player, 'shade')

  for (const part of [o, hut, bus]) finish(part, { wash: 0.35, ground: 0.05 })
  for (const [part, { batch }] of [[o, signs], [hut, hut.signs], [bus, bus.signs]] as const) {
    part.kit.mesh(batch, new MeshBasicMaterial({ map: sheet.texture, vertexColors: true }), { name: 'signs' })
  }
  // The gate at the miqat line goes as a whole. Washing place, trunks and stones open up instead.
  standAside(root, new Set(['things', 'metal', 'signs']), [{ x: 0, z: LINE.z, along: LINE.post, reach: LINE.post + 0.6, half: 0.3 }], player)
  const open = cutOut(root, (name) => IN_THE_WAY.has(name))
  const land = root.getObjectByName('ground')!
  land.frustumCulled = false
  land.onBeforeRender = (_renderer, _scene, { position: eye }) => {
    for (const { kit: { root: whole }, block } of [hut, bus]) whole.visible = castSegment(player, eye, block, 0.5) === 1
  }
  root.add(hut.kit.root, bus.kit.root)

  return {
    map, root, tall: [],
    update(_dt, at) { player.x = at.x; player.z = at.z; open(at) },
    dispose: () => { for (const part of [hut, bus, o]) part.kit.dispose() },
  }
}

/** Sand, stones along the edge and three rows of low hills. */
function addLand({ kit, hour, fine, far, things }: Outdoors): void {
  const { root } = kit
  const wide = noise(12), sand = new Color('#dcc39a'), warm = new Color('#d3b083'), pale = new Color('#ead7b4')
  addGround(kit, {
    hour, fine, map: gritTexture({ size: fine ? 1024 : 512, seed: 5, grains: fine ? 5200 : 2000, stones: 110, largest: 7 }),
    across: 9, level: 34, roll: 3.4, glow: 0.05,
    colour: (at, into) => {
      const n = wide(at.x / 11, at.z / 11) + 0.4 * wide(at.x / 4, at.z / 4)
      return into.copy(sand).lerp(n > 0 ? pale : warm, Math.min(1, Math.abs(n) * 0.8))
    },
  })
  // The roads stay level where the land beyond the edge begins to roll.
  const land = root.getObjectByName('ground') as Mesh, p = land.geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), off = Math.min(Math.abs(z - BUS.z), z > 0 ? Math.abs(x) : Infinity)
    p.setY(i, p.getY(i) * Math.min(1, Math.max(0, (off - 9) / 12)) - 0.02)
  }
  land.geometry.computeVertexNormals()

  const steps = fine ? 84 : 48
  addHills(far, { radius: 112, height: 9, swing: 6, seed: 3, colour: '#c9a57c', steps })
  addHills(far, { radius: 158, height: 19, swing: 10, seed: 8, colour: '#bd9677', steps })
  addHills(far, { radius: 214, height: 34, swing: 14, seed: 14, colour: '#b59a8a', steps })

  const random = seeded(31), stone = new Batch()
  stone.add(rock(4, { detail: fine ? 1 : 0 }), '#ffffff', { tone: rockTone })
  const edge = edgeStones(map.bounds, random, onRoad)
  const mesh = kit.instances(stone, buildingStone(hour), edge, { name: 'edge-stones', cast: true, receive: true })
  tint(mesh, ['#c9ae8a', '#bb9d7b', '#d6c0a0', '#b0987d'], random)

  // Boulders and dry bushes beyond the edge, so the land does not stop there.
  for (let i = 0; i < (fine ? 34 : 18); i++) {
    const a = random() * Math.PI * 2, r = 31 + random() * 30, at = { x: Math.cos(a) * r, z: Math.sin(a) * r }
    if (Math.abs(at.x) < 6 || Math.abs(at.z + 19) < 5) continue
    const size = 0.5 + random() * 1.5
    if (random() > 0.5) things.add(rock(i + 20, { detail: 1 }), '#bfa27f', { at: { ...at, turn: random() * 6, scale: [size * 1.3, size, size] }, tone: rockTone })
    else addBush(things, at, 0.5 + random() * 0.5, random)
  }
  for (const [x, z] of [[-18.6, 17.5], [18.4, 7.5], [-18.8, 5], [18.9, -3.4], [-19, -13], [8, 20.9], [-9, 20.8]] as const) addBush(things, { x, z }, 0.42, random)
}

/** A low desert bush: thin blades leaning out. It is soft and ankle high, so people walk past it. */
function addBush(things: Batch, at: Vec2, size: number, random: () => number): void {
  for (let i = 0; i < 9; i++) {
    const blade = rock(1, { detail: 0 }).scale(0.07, 0.85, 0.07)
    things.add(blade, i % 2 ? '#8d9560' : '#a5a673', { at: placed({ ...at, turn: i * 0.7 + random(), tilt: 0.25 + random() * 0.6, scale: size }) })
  }
}

export const place: PlaceModule = { map, create }
