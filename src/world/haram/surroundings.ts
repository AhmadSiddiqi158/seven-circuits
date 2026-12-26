// What stands behind the arcade: the outer building, four plain minarets, the city and the hills of Makkah.
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, type Matrix4 } from 'three'
import { placed } from '../shared/kit.ts'
import { addMerlons, archPanel, block, within } from '../shared/shapes.ts'
import { seeded } from '../shared/textures.ts'
import { GATE, at, facingCentre } from './layout.ts'
import { COLOURS, type Parts } from './parts.ts'

const FULL = Math.PI * 2
const GATE_ANGLE = Math.atan2(-60, GATE.x)

export const MINARETS = [{ x: -27, z: -58 }, { x: 29, z: -58 }, { x: -20, z: 61 }, { x: 28, z: 61 }]

export function addSurroundings(parts: Parts): void {
  addOuterBuilding(parts)
  for (const m of MINARETS) addMinaret(parts, placed({ ...m, turn: Math.atan2(-m.x, -m.z) }))
  addCity(parts)
  addHills(parts)
}

function addOuterBuilding({ stone, lamps, hour, fine }: Parts): void {
  const parts = 40, radius = 66, height = 21, width = 2 * radius * Math.tan(Math.PI / parts) + 0.02
  const pane = new Color(hour.windows).getStyle()
  for (let i = 0; i < parts; i++) {
    const angle = GATE_ANGLE + (i / parts) * FULL
    if (i <= 1 || i === parts - 1) continue            // open behind the gate
    const wall = placed({ ...at(angle, radius), turn: facingCentre(angle) })
    const tall = i % 5 === 0 ? 2.4 : 0
    stone.add(block(width, height + tall, 5).translate(0, 0, -2.5), '#e2d8c8', { at: wall, tone: (p) => 0.84 + 0.16 * Math.min(1, p.y / height) })
    stone.add(block(width, 0.5, 0.7), COLOURS.marbleDeep, { at: within(wall, { y: height - 0.9 }) })
    if (tall || fine) addMerlons(stone, width, 5, 0.9, 0.4, '#e2d8c8', within(wall, { y: height + tall, z: -0.3 }))
    // Only the windows above the arcade roof can be seen from the courtyard.
    for (const x of [-3.4, 0, 3.4]) {
      lamps.add(archPanel({ x, half: 0.75, bottom: height - 5.6, spring: height - 3.1, rise: 1 }, 3).translate(0, 0, 0.05), pane, { at: wall })
    }
  }
}

function addMinaret({ stone, metal, lamps, hour, fine }: Parts, spot: Matrix4): void {
  const sides = fine ? 12 : 8
  const shaft = (y: number, high: number, bottom: number, top: number, colour: string, n = sides) =>
    stone.add(new CylinderGeometry(top, bottom, high, n, 1, true).rotateY(Math.PI / n).translate(0, high / 2, 0), colour, { at: within(spot, { y }) })
  const balcony = (y: number, r: number) => {
    stone.add(new CylinderGeometry(r * 1.55, r * 0.98, 0.9, sides).translate(0, 0.45, 0), COLOURS.marbleTrim, { at: within(spot, { y }) })
    stone.add(new CylinderGeometry(r * 1.55, r * 1.55, 0.7, sides, 1, true).translate(0, 1.25, 0), COLOURS.marble, { at: within(spot, { y }) })
    stone.add(new CylinderGeometry(r * 1.62, r * 1.62, 0.12, sides).translate(0, 1.62, 0), COLOURS.marbleDeep, { at: within(spot, { y }) })
    lamps.add(new CylinderGeometry(r * 1.03, r * 1.03, 0.35, sides, 1, true).translate(0, 2.1, 0),
      new Color(hour.lamps > 0 ? '#ffffff' : COLOURS.marbleTrim).getStyle(), { at: within(spot, { y }) })
  }
  stone.add(block(5.4, 17, 5.4), COLOURS.marble, { at: spot, tone: (p) => 0.86 + 0.14 * Math.min(1, p.y / 14) })
  stone.add(block(6, 0.5, 6), COLOURS.marbleTrim, { at: within(spot, { y: 17 }) })
  shaft(17.5, 1.6, 2.7, 2.1, COLOURS.marbleTrim, 8)
  shaft(19.1, 7.4, 2.0, 1.85, COLOURS.marble, 8)
  balcony(26.5, 1.8)
  shaft(28.1, 6.4, 1.5, 1.35, COLOURS.marble)
  for (const y of [29.4, 31.2, 33]) shaft(y, 0.35, 1.56, 1.52, COLOURS.warm)
  balcony(34.4, 1.32)
  shaft(36, 3, 0.95, 0.9, COLOURS.marble)
  stone.add(new CylinderGeometry(1.15, 1, 0.3, sides).translate(0, 0.15, 0), COLOURS.marbleTrim, { at: within(spot, { y: 39 }) })
  stone.add(new SphereGeometry(1.05, sides, 6, 0, FULL, 0, Math.PI * 0.62).scale(1, 1.35, 1), COLOURS.dome, { at: within(spot, { y: 39.7 }), smooth: true })
  metal.add(new ConeGeometry(0.16, 1.9, 6), COLOURS.gold, { at: within(spot, { y: 41.9 }) })
  metal.add(new SphereGeometry(0.28, 8, 6), COLOURS.gold, { at: within(spot, { y: 41.5 }) })
}

/** Plain blocks for the city. No real building is copied. */
function addCity({ far, lamps, hour, fine }: Parts): void {
  const random = seeded(21), walls = ['#d9cbb6', '#cfbfa8', '#e0d5c4', '#c8bba9', '#d4c4b2']
  const count = fine ? 72 : 40
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * FULL + random() * 0.06, radius = 96 + random() * 46
    if (Math.abs(Math.sin((angle - GATE_ANGLE) / 2)) < 0.12) continue       // the view out of the gate stays open
    const width = 8 + random() * 10, high = 12 + random() ** 2 * 26 + (radius - 96) * 0.12, deep = 8 + random() * 6
    const spot = placed({ ...at(angle, radius), turn: facingCentre(angle) + (random() - 0.5) * 0.3 })
    const colour = walls[Math.floor(random() * walls.length)]!
    far.add(block(width, high, deep), colour, { at: spot, tone: (p) => 0.86 + 0.14 * (p.y / high) })
    if (random() > 0.5) far.add(block(width * 0.5, 3, deep * 0.5), colour, { at: within(spot, { x: width * 0.12, y: high }) })
    if (hour.lamps === 0) continue
    for (let w = 0; w < 7; w++) {
      if (random() > hour.lamps * 0.8) continue
      const x = (Math.floor(random() * 5) - 2) * (width / 6), y = high - 2 - Math.floor(random() * 5) * 2.6
      if (y > 4) lamps.add(new PlaneGeometry(0.9, 1.1), random() > 0.5 ? '#f0b565' : '#d99a50', { at: within(spot, { x, y, z: deep / 2 + 0.05 }) })
    }
  }
}

function addHills({ far, fine }: Parts): void {
  const steps = fine ? 90 : 48
  const ridge = (radius: number, base: number, swing: number, shift: number, colour: string) => {
    const high = (i: number) => {
      const a = ((i % steps) / steps) * FULL
      return base + swing * (0.5 * Math.sin(a * 3 + shift) + 0.3 * Math.sin(a * 7 + shift * 2.1) + 0.24 * Math.sin(a * 17 + shift) + 0.14 * Math.sin(a * 29 + shift * 3))
    }
    const position: number[] = []
    const put = (i: number, level: number) => {
      const wobble = level === 1 ? 6 * Math.sin(i * 2.4 + shift) : 0
      const p = at(((i % steps) / steps) * FULL, radius + level * 13 + wobble)
      position.push(p.x, level === 0 ? -1 : high(i) * (level === 1 ? 0.55 + 0.1 * Math.sin(i * 1.7) : 1), p.z)
    }
    for (let i = 0; i < steps; i++) {
      for (const l of [0, 1]) {
        put(i, l); put(i + 1, l + 1); put(i + 1, l)
        put(i, l); put(i, l + 1); put(i + 1, l + 1)
      }
    }
    far.add(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)), colour)
  }
  ridge(168, 30, 15, 0.6, '#a58f78')
  ridge(205, 47, 17, 2.4, '#b3a08d')
}
