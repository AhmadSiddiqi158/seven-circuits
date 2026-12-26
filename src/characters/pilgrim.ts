import type { Object3D } from 'three'
import type { Outfit, PilgrimId, Pose } from '../types.ts'
import type { Garment } from './figure.ts'
import { createPerson, type PersonLook } from './person.ts'
import type { Palette } from './sculpt.ts'

const IHRAM_WHITE = 0xfbfaf6
const FIXED = { dark: 0x2a1d18, light: 0xf4f1ea, shoe: 0x7a5236, prop: 0x8a6b4a, cup: 0x6fa3c7 }

type Everyday = Omit<PersonLook, 'palette'> & { palette: Palette; ihram: Pick<Palette, 'main' | 'accent'> }
const LOOKS: Record<PilgrimId, Everyday> = {
  tariq: {
    build: 'man', height: 1.76, garment: 'longShirt', hair: 'short', beard: 'short',
    palette: { ...FIXED, skin: 0xc58a62, hair: 0x2b211d, main: 0x3f74ad, accent: 0x3f74ad, under: 0xe4dfd3, lip: 0x9c5a4a },
    ihram: { main: IHRAM_WHITE, accent: IHRAM_WHITE },
  },
  nadia: {
    build: 'woman', height: 1.66, garment: 'dress', hair: 'covered',
    palette: { ...FIXED, skin: 0xd9a17c, hair: 0x4a3328, main: 0x7a3f68, accent: 0xb5d3e6, under: 0x7a3f68, lip: 0xb0665c },
    ihram: { main: 0xb7c5cd, accent: 0xf4f4f0 },
  },
  sami: {
    build: 'child', height: 1.32, garment: 'top', hair: 'curly',
    palette: { ...FIXED, skin: 0xb97f58, hair: 0x33241d, main: 0xf0bf3f, accent: 0xf0bf3f, under: 0x46607f, lip: 0x99584a },
    ihram: { main: IHRAM_WHITE, accent: IHRAM_WHITE },
  },
  hana: {
    build: 'child', height: 1.28, garment: 'dress', hair: 'covered',
    palette: { ...FIXED, skin: 0xe0ab85, hair: 0x5a3d2c, main: 0x2f8f8c, accent: 0xf1efe8, under: 0x2f8f8c, lip: 0xb96f62 },
    ihram: { main: 0xc3cfc6, accent: 0xf6f4ee },
  },
}
const isMale = (id: PilgrimId): boolean => id === 'tariq' || id === 'sami'

/** Men and boys change into two plain white cloths. Women and girls keep the same kind of clothes, in a calm colour. */
function lookFor(id: PilgrimId, outfit: Outfit): PersonLook {
  const { ihram, ...look } = LOOKS[id]
  if (outfit === 'everyday') return look
  const garment: Garment = isMale(id) ? (outfit === 'ihramShoulder' ? 'ihramShoulder' : 'ihram') : look.garment
  return { ...look, garment, palette: { ...look.palette, ...ihram } }
}

export interface Pilgrim {
  /** Place it with root.position and root.rotation.y = heading. The feet are at y = 0. */
  readonly root: Object3D
  readonly triangles: number
  readonly pose: Pose
  setOutfit(outfit: Outfit): void
  setPose(pose: Pose): void
  setSpeed(mps: number): void
  update(dt: number): void
  dispose(): void
}

export function createPilgrim({ id, outfit, quality }: { id: PilgrimId; outfit: Outfit; quality: 'low' | 'high' }): Pilgrim {
  const person = createPerson(lookFor(id, outfit), { quality })
  let worn = outfit
  return {
    root: person.root,
    get triangles() { return person.triangles },
    get pose() { return person.pose },
    setOutfit(next) {
      if (next === worn) return
      worn = next
      person.dress(lookFor(id, next))
      person.update(0)
    },
    setPose: person.setPose, setSpeed: person.setSpeed, update: person.update, dispose: person.dispose,
  }
}
