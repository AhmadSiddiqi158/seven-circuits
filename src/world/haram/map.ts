// Where the pilgrim can walk in Masjid al-Haram, and where each act happens. Plain data, no Three.js.
import type { Collider, PlaceMap, Vec2 } from '../../types.ts'
import {
  BAYS, EXIT, GATE, HIJR, KAABA, LINE_ANGLE, MAQAM, RING, START, YEMENI_CORNER, ZAMZAM, at, bayDistance, facingCentre,
} from './layout.ts'

const FULL = Math.PI * 2
const box = (x: number, z: number, halfX: number, halfZ: number, angle = 0): Collider => ({ shape: 'box', x, z, halfX, halfZ, angle })
const KAABA_CENTRE: Vec2 = { x: 0, z: 0 }

const HIJR_PARTS = 14
const hijrWall = Array.from({ length: HIJR_PARTS }, (_, i): Collider => {
  const angle = ((i + 0.5) / HIJR_PARTS) * Math.PI
  const spot = at(angle, HIJR.outer - HIJR.thick / 2)
  return box(spot.x, spot.z + HIJR.z, HIJR.outer * Math.sin(Math.PI / HIJR_PARTS / 2) + 0.05, HIJR.thick / 2, facingCentre(angle))
})
// The rope posts between the ends of the Hijr wall and the Kaaba.
const ropeLength = -HIJR.z - KAABA.halfZ
const ropes = [-1, 1].map((side) =>
  box(side * (HIJR.outer - HIJR.thick / 2), HIJR.z + ropeLength / 2, 0.15, ropeLength / 2 + 0.1))

const arcade = BAYS.map((bay): Collider => {
  const depth = 1.5
  const spot = at(bay.angle, bayDistance(bay) - 0.45 + depth)
  return box(spot.x, spot.z, bay.width / 2 + 0.15, depth, facingCentre(bay.angle))
})
const gateWalls = [-1, 1].map((side) =>
  box(GATE.x + side * (GATE.half + GATE.wall / 2), (GATE.front + GATE.back) / 2, GATE.wall / 2, (GATE.back - GATE.front) / 2))
const exitWalls = [-1, 1].map((side) =>
  box((EXIT.front + EXIT.back) / 2, EXIT.z + side * (EXIT.half + EXIT.wall / 2), (EXIT.back - EXIT.front) / 2, EXIT.wall / 2))

/** Points along the ideal ring, going anticlockwise from the start line to beside the Yemeni Corner. */
const ringWalk = (parts: number): Vec2[] => {
  const from = Math.atan2(-(START.z - RING.z) / RING.rz, START.x / RING.rx)
  const to = Math.PI - from
  return Array.from({ length: parts + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / parts
    return { x: RING.x + RING.rx * Math.cos(t), z: RING.z - RING.rz * Math.sin(t) }
  })
}
const yemeniAngle = Math.atan2(-YEMENI_CORNER.z, YEMENI_CORNER.x)

export const KAABA_WALLS = box(0, 0, KAABA.halfX + KAABA.baseOut, KAABA.halfZ + KAABA.baseOut)

export const map: PlaceMap = {
  id: 'haram',
  bounds: { minX: -46, maxX: EXIT.back - 1, minZ: -46, maxZ: GATE.back - 0.4 },
  spawn: { x: GATE.x, z: 56, heading: Math.PI },
  spawns: {
    U3: { x: 5, z: 26, heading: Math.PI }, U4: { x: 10, z: 10, heading: 2.4 }, U5: { x: 24, z: 3, heading: 2.3 },
    H7: { x: 5, z: 38, heading: Math.PI }, H9: { x: 5, z: 38, heading: Math.PI },
  },
  colliders: [
    KAABA_WALLS,
    ...hijrWall, ...ropes,
    { shape: 'circle', x: MAQAM.x, z: MAQAM.z, r: 0.95 },
    ...ZAMZAM.map((s) => box(s.x, s.z, 0.5, 0.5)),
    ...arcade, ...gateWalls, ...exitWalls,
  ],
  zones: {
    gate: { x: GATE.x, z: 50, r: 2.5, label: 'the gate', face: { x: GATE.x, z: 0 } },
    view: { x: GATE.x, z: 40, r: 3, label: 'the edge of the courtyard', face: KAABA_CENTRE },
    start: { ...START, r: 1.5, label: 'the Black Stone line', face: { x: KAABA.halfX, z: KAABA.halfZ } },
    yemeni: { x: -START.x, z: START.z, r: 2.5, label: 'the Yemeni Corner' },
    maqam: { x: 21, z: -0.5, r: 2.5, label: 'the place behind Maqam Ibrahim', face: KAABA_CENTRE },
    // Beyond the stations, so that facing them is also facing the Kaaba. The radius reaches both sides.
    zamzam: { x: 36.2, z: -8, r: 3.6, label: 'the Zamzam water', face: { x: 34, z: -8 } },
    exit: { x: 43, z: EXIT.z, r: 3, label: "the way to sa'i", face: { x: 50, z: EXIT.z } },
  },
  circuit: {
    centre: KAABA_CENTRE,
    startAngle: LINE_ANGLE,
    marks: { yemeni: (yemeniAngle - LINE_ANGLE + FULL) % FULL },
    ring: { ...RING },
  },
  paths: {
    gate: [{ x: 10, z: 15 }, { x: 8, z: 30 }, { x: GATE.x, z: 40 }, { x: GATE.x, z: 50 }],
    view: [{ x: GATE.x, z: 50 }, { x: GATE.x, z: 40 }],
    start: [{ x: GATE.x, z: 40 }, { x: 6, z: 26 }, { x: 7.6, z: 14 }, { ...START }],
    yemeni: ringWalk(18),
    maqam: [{ ...START }, { x: 14, z: 8.5 }, { x: 20, z: 5 }, { x: 21, z: -0.5 }],
    zamzam: [{ x: 21, z: -0.5 }, { x: 29, z: -1.5 }, { x: 35.6, z: -3.2 }, { x: 36.2, z: -8 }],
    exit: [{ x: 36.2, z: -8 }, { x: 37.6, z: -3 }, { x: 43, z: EXIT.z }],
  },
}
