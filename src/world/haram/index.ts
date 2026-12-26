// Masjid al-Haram as a 3D place: a handful of merged meshes built from src/world/haram/layout.ts.
import { AdditiveBlending, DoubleSide, Group, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, type BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Place, PlaceModule, PlaceOptions, Vec2 } from '../../types.ts'
import { cutOut } from '../shared/cut-out.ts'
import { HOURS } from '../shared/hours.ts'
import { Batch, Kit, glowInOwnColour } from '../shared/kit.ts'
import { SoftGround } from '../shared/shapes.ts'
import { standAside } from '../shared/stand-aside.ts'
import { signSheet } from '../shared/textures.ts'
import { addArcade, addGreenLight, addPortals } from './arcade.ts'
import { addFloor, addZamzam } from './floor.ts'
import { addHijr, addKaaba, addMaqam } from './kaaba.ts'
import { EXIT, GATE, LINE_ANGLE, MAQAM, ZAMZAM, at } from './layout.ts'
import { KAABA_WALLS, map } from './map.ts'
import { CLOTH, buildingStone, type Parts } from './parts.ts'
import { addSurroundings } from './surroundings.ts'

/** The buildings round the courtyard open up when they come between the camera and the pilgrim. No part of the Kaaba is in these. */
const BUILDINGS = new Set(['arcade', 'arcade-rooms', 'arcade-lamps', 'stone', 'passages', 'lamps', 'city-and-hills'])

/** `crowd` is empty: add the walking crowd to it. It is the owner's to dispose of. */
export type HaramPlace = Place & { readonly crowd: Group }

function create({ quality, time }: PlaceOptions): HaramPlace {
  const root = new Group()
  root.name = 'haram'
  const fine = quality === 'high', hour = HOURS[time], kit = new Kit(root, fine)
  const parts: Parts = {
    kit, hour, fine, cloth: CLOTH[time], stone: new Batch(), solid: new Batch(), metal: new Batch(), interior: new Batch(), lamps: new Batch(),
    ground: new Batch(), far: new Batch(), shade: new SoftGround(), glow: new SoftGround(),
  }

  addFloor(parts, (all: BufferGeometry[]) => mergeGeometries(all))
  addKaaba(parts)
  addHijr(parts)
  addMaqam(parts)
  addZamzam(parts)
  addArcade(parts)
  addPortals(parts)
  addGreenLight(parts)
  addSurroundings(parts)
  addSigns(parts)

  kit.mesh(parts.stone, buildingStone(hour), { name: 'stone' })
  kit.mesh(parts.solid, buildingStone(hour, 0.45), { name: 'courtyard-stone', cast: true, receive: true })
  kit.mesh(parts.metal, glowInOwnColour(new MeshStandardMaterial({
    vertexColors: true, metalness: 0.15, roughness: 0.34, emissive: '#fff0d8', emissiveIntensity: 0.1 + hour.lamps * 0.35,
  })), { name: 'metal' })
  kit.mesh(parts.interior, new MeshBasicMaterial({ vertexColors: true, color: hour.interior, side: DoubleSide }), { name: 'passages' })
  kit.mesh(parts.lamps, new MeshBasicMaterial({ vertexColors: true, color: hour.lampGlass }), { name: 'lamps' })
  kit.mesh(parts.far, new MeshLambertMaterial({ vertexColors: true }), { name: 'city-and-hills' })
  kit.mesh(parts.ground, glowInOwnColour(new MeshLambertMaterial({
    vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, emissive: '#fff0d6', emissiveIntensity: hour.floorGlow,
  })), { name: 'ground-inlays', receive: true })
  kit.mesh(parts.shade.build().translate(0, 0.03, 0), new MeshBasicMaterial({
    vertexColors: true, color: '#2a2018', transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), { name: 'contact-shade', order: 1 })
  kit.mesh(parts.glow.build().translate(0, 0.035, 0), new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: AdditiveBlending, fog: false,
  }), { name: 'lamp-light', order: 2 })

  const crowd = new Group()
  crowd.name = 'crowd'
  root.add(crowd)

  const player: Vec2 = { x: map.spawn.x, z: map.spawn.z }, taps = ZAMZAM[0]!.x, middle = (ZAMZAM[0]!.z + ZAMZAM.at(-1)!.z) / 2
  standAside(root, new Set(['courtyard-stone', 'metal', 'maqam-glass', 'signs']), [
    { x: MAQAM.x, z: MAQAM.z, reach: 1.2, half: 0.8 },
    ...[-3.3, 0, 3.3].map((z) => ({ x: taps, z: middle + z, reach: 1.7, half: 1.7 })),
  ], player)
  const open = cutOut(root, (name) => BUILDINGS.has(name))

  // Nothing here moves: the Kaaba never reacts, and the pilgrims bring the life.
  return {
    map, root, crowd,
    tall: [KAABA_WALLS],                // only the Kaaba keeps the camera away: it is never seen through
    update(_dt, at) { player.x = at.x; player.z = at.z; open(at) },
    dispose: () => kit.dispose(),
  }
}

function addSigns({ kit }: Parts): void {
  const board = { ink: '#f7fbf9', board: '#1e5a4a', edge: '#d8ae3c' }
  const sheet = signSheet([
    { text: 'Start line', ink: '#4a3f36' },
    { text: "To sa'i", ...board },
    { text: 'Gate', ...board },
    { text: 'Zamzam', ...board },
  ])
  kit.own(sheet.texture)
  const signs = new Batch(true)
  // Read by someone walking the ring: the letters run outwards along the line, just before it.
  const label = at(LINE_ANGLE, 15.6), before = { x: Math.sin(LINE_ANGLE), z: Math.cos(LINE_ANGLE) }
  signs.add(sheet.plane(0, 3.6).rotateX(-Math.PI / 2), '#ffffff',
    { at: { x: label.x + before.x * 0.72, y: 0.05, z: label.z + before.z * 0.72, turn: LINE_ANGLE } })
  signs.add(sheet.plane(1, 5), '#ffffff', { at: { x: EXIT.front - 0.25, y: EXIT.spring + EXIT.rise + 0.85, z: EXIT.z, turn: -Math.PI / 2 } })
  signs.add(sheet.plane(2, 5), '#ffffff', { at: { x: GATE.x, y: GATE.spring + GATE.rise + 0.9, z: GATE.front - 0.3, turn: Math.PI } })
  const row = { x: ZAMZAM[0]!.x, z: (ZAMZAM[0]!.z + ZAMZAM.at(-1)!.z) / 2 }
  for (const side of [-1, 1]) {
    signs.add(sheet.plane(3, 3), '#ffffff', { at: { x: row.x + side * 0.09, y: 3.42, z: row.z, turn: (side * Math.PI) / 2 } })
  }
  kit.mesh(signs, new MeshBasicMaterial({ map: sheet.texture, vertexColors: true, transparent: true, alphaTest: 0.05 }), { name: 'signs', order: 3 })
}

export const place: PlaceModule & { create(options: PlaceOptions): HaramPlace } = { map, create }
