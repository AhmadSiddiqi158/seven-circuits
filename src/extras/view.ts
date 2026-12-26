// The people to meet and the places to look closer at, in 3D.
import { Group } from 'three'
import { createPerson, type Person, type PersonLook } from '../characters/person.ts'
import { createSpot, type MarkerColors } from '../engine/markers.ts'
import { clamp, headingOf, wrapAngle } from '../engine/maths.ts'
import type { Ground, Outfit, Vec2 } from '../types.ts'
import { isMeeting, type Extra } from './spots.ts'

const NOTICE = 4                                                    // metres at which someone turns to the player
const NOD = 1.6                                                     // seconds a greeting lasts
const TURN = 3.5                                                    // radians a second

type Who = 'farida' | 'noor' | 'kamal' | 'rashid'
const FIXED = { dark: 0x2a1d18, light: 0xf4f1ea, shoe: 0x6b4a34, prop: 0x3b4048, cup: 0x6fa3c7 }
const WHITE = 0xfbfaf6
/** All invented. `ihram` replaces the clothes while the pilgrim is in ihram. */
const LOOKS: Record<Who, PersonLook & { ihram: Partial<PersonLook> & { main: number; accent: number } }> = {
  farida: {
    build: 'woman', height: 1.64, garment: 'dress', hair: 'covered', ihram: { main: 0x9a7f93, accent: 0xf3eff2 },
    palette: { ...FIXED, skin: 0xb98560, hair: 0x33241d, main: 0x6d3a5e, accent: 0x8f5b80, under: 0x6d3a5e, lip: 0x9c5a4e },
  },
  noor: {
    build: 'child', height: 1.18, garment: 'dress', hair: 'covered', ihram: { main: 0xf0dfa6, accent: 0xfaf8f2 },
    palette: { ...FIXED, skin: 0xc99069, hair: 0x33241d, main: 0xf2c33d, accent: 0xfaf8f2, under: 0xf2c33d, lip: 0xb06a5c },
  },
  kamal: {
    build: 'man', height: 1.8, garment: 'coat', hair: 'short', beard: 'short', ihram: { garment: 'ihram', main: WHITE, accent: WHITE },
    palette: { ...FIXED, skin: 0xb77f59, hair: 0x2b211d, main: 0x6d737c, accent: 0xe8e4da, under: 0x4a4f57, lip: 0x96584a },
  },
  rashid: {
    build: 'man', height: 1.7, garment: 'longShirt', hair: 'short', beard: 'full', ihram: { garment: 'ihram', main: WHITE, accent: WHITE },
    palette: { ...FIXED, skin: 0x9f6d4b, hair: 0xe9e6df, main: 0x4d7c5f, accent: 0x4d7c5f, under: 0xe4dfd3, lip: 0x8a5044 },
  },
}
/** Who stands at each spot, and how far beside it. */
const PRESENT: Record<string, readonly (readonly [Who, number])[]> = {
  P1: [['farida', 0]], P2: [['kamal', 0.45], ['noor', -0.4]], P3: [['rashid', 0]], P4: [['noor', -0.4], ['kamal', 0.45]], P5: [['farida', 0]], P6: [['farida', 0]],
  P7: [['rashid', 0]], P8: [['noor', -0.4], ['kamal', 0.45]], P9: [['kamal', 0.45], ['noor', -0.4]], P10: [['noor', -0.4], ['kamal', 0.45]], P11: [['farida', 0]], P12: [['rashid', 0]],
}
function dressed(who: Who, outfit: Outfit): PersonLook {
  const { ihram: { main, accent, ...change }, ...look } = LOOKS[who]
  return outfit === 'everyday' ? look : { ...look, ...change, palette: { ...look.palette, main, accent } }
}

export interface ExtrasView {
  readonly root: Group
  /** `open` is false while extras stay quiet: the rings go, and the people only stand there. */
  show(extras: readonly Extra[], open: boolean, outfit: Outfit, known: (id: string) => boolean): void
  update(dt: number, player: Vec2): void
  dispose(): void
}

export function createExtras({ quality, calm, colors, ground = () => 0 }: { quality: 'low' | 'high'; calm: boolean; colors: MarkerColors; ground?: Ground }): ExtrasView {
  const root = new Group()
  let people: { person: Person; at: Vec2; greeted: boolean; nod: number }[] = []
  let rings: ReturnType<typeof createSpot>[] = []
  let whoNow = '', whereNow = '', quiet = false

  return {
    root,
    show(extras, open, outfit, known) {
      quiet = !open
      const wear = outfit === 'everyday' ? 'everyday' : 'ihram'
      const meetings = extras.filter((e) => isMeeting(e.id)), sights = extras.filter((e) => !isMeeting(e.id))
      const who = `${wear} ${meetings.map((e) => e.id).join()}`, where = sights.map((e) => `${e.id}${known(e.id) ? '+' : ''}`).join()
      if (who !== whoNow) {
        whoNow = who
        for (const { person } of people) person.dispose()
        people = meetings.flatMap((e) => PRESENT[e.id]!.map(([name, beside]) => {
          const person = createPerson(dressed(name, wear), { quality, chair: name === 'rashid' })
          const at = { x: e.x + beside, z: e.z }
          person.root.position.set(at.x, ground(at), at.z)
          root.add(person.root)
          return { person, at, greeted: false, nod: 0 }
        }))
      }
      if (where !== whereNow) {
        whereNow = where
        for (const ring of rings) ring.dispose()
        rings = sights.map((e) => {
          const ring = createSpot({ colors, reducedMotion: calm, seen: known(e.id) })
          ring.root.position.set(e.x, ground(e) + 0.022, e.z)
          root.add(ring.root)
          return ring
        })
      }
      for (const ring of rings) ring.root.visible = open
    },
    update(dt, player) {
      for (const one of people) {
        const { person, at } = one
        const near = !quiet && Math.hypot(player.x - at.x, player.z - at.z) < NOTICE
        if (near) {
          const gap = wrapAngle(headingOf(player.x - at.x, player.z - at.z) - person.root.rotation.y)
          person.root.rotation.y += clamp(gap, -TURN * dt, TURN * dt)
          if (!one.greeted) { one.greeted = true; one.nod = NOD; person.setPose('greet') }
        }
        if (one.nod > 0 && (one.nod -= dt) <= 0) person.setPose('stand')
        person.update(dt)
      }
      for (const ring of rings) ring.update(dt)
    },
    dispose() {
      for (const { person } of people) person.dispose()
      for (const ring of rings) ring.dispose()
      root.removeFromParent()
    },
  }
}
