// The batches an open place paints into, and the materials they end up with. One batch becomes one mesh.
import { AdditiveBlending, CanvasTexture, DoubleSide, FrontSide, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Points, PointsMaterial, BufferGeometry, Vector3, type Object3D } from 'three'
import type { PlaceOptions, Vec2 } from '../../types.ts'
import { HOURS, type Hour } from './hours.ts'
import { Batch, Kit, glowInOwnColour } from './kit.ts'
import { SoftGround } from './shapes.ts'

export type Outdoors = {
  kit: Kit; hour: Hour; time: PlaceOptions['time']; fine: boolean
  things: Batch                // everything solid that stands on the ground and casts a shadow
  metal: Batch                 // painted metal and glass, with a soft shine
  cloth: Batch                 // thin sheets, seen from both sides
  lamps: Batch                 // gives off light
  ground: Batch                // mats, carpets and roads just above the ground
  far: Batch                   // hills and camps on the horizon
  shade: SoftGround; glow: SoftGround
}

export function outdoors(root: Object3D, { quality, time }: PlaceOptions): Outdoors {
  const fine = quality === 'high', batch = () => new Batch()
  return {
    kit: new Kit(root, fine), hour: HOURS[time], time, fine, things: batch(), metal: batch(), cloth: batch(), lamps: batch(), ground: batch(), far: batch(),
    shade: new SoftGround(), glow: new SoftGround(),
  }
}

/** Lit by the sky, and after dark by lamps this scene does not simulate one by one. `wash` says how strongly. */
export const dayAndNight = (hour: Hour, wash: number, both = false): MeshLambertMaterial => glowInOwnColour(new MeshLambertMaterial({
  vertexColors: true, emissive: hour.lamps ? '#ffe0bb' : '#fff6ea', emissiveIntensity: 0.18 + hour.lamps * wash, side: both ? DoubleSide : FrontSide,
}))

export type Look = { wash?: number; ground?: number; far?: number; shade?: string }
export function finish({ kit, hour, things, metal, cloth, lamps, ground, far, shade, glow }: Outdoors, look: Look = {}): void {
  const { wash = 0.2, far: farWash = 0 } = look
  kit.mesh(things, dayAndNight(hour, wash), { name: 'things', cast: true, receive: true })
  kit.mesh(cloth, dayAndNight(hour, wash, true), { name: 'cloth', cast: true })
  kit.mesh(metal, glowInOwnColour(new MeshStandardMaterial({
    vertexColors: true, metalness: 0.1, roughness: 0.36, emissive: '#fff0d8', emissiveIntensity: 0.12 + hour.lamps * wash,
  })), { name: 'metal', cast: true })
  kit.mesh(lamps, new MeshBasicMaterial({ vertexColors: true, color: hour.lampGlass }), { name: 'lamps' })
  kit.mesh(far, glowInOwnColour(new MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: farWash })), { name: 'hills-and-camps' })
  kit.mesh(ground, glowInOwnColour(new MeshLambertMaterial({
    vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, emissive: '#fff0d6', emissiveIntensity: hour.floorGlow + (look.ground ?? 0),
  })), { name: 'mats-and-road', receive: true })
  const soft = (shape: SoftGround, y: number, name: string, order: number, material: MeshBasicMaterial) => {
    const built = shape.build()
    if (built.getAttribute('position').count === 0) { built.dispose(); material.dispose(); return }
    kit.mesh(built.translate(0, y, 0), material, { name, order })
  }
  const flat = { vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true } as const
  soft(shade, 0.04, 'contact-shade', 1, new MeshBasicMaterial({ ...flat, color: look.shade ?? '#2a2018', polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  soft(glow, 0.045, 'lamp-light', 2, new MeshBasicMaterial({ ...flat, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: AdditiveBlending, fog: false }))
}

export const ringOf = (at: Vec2, r: number, sides = 20): Vec2[] =>
  Array.from({ length: sides }, (_, i) => ({ x: at.x + Math.cos((i / sides) * 6.28319) * r, z: at.z - Math.sin((i / sides) * 6.28319) * r }))
/** Soft shade where something meets the ground. */
export const groundShade = (shade: SoftGround, at: Vec2, from: number, to: number, strength = 0.36): void => {
  shade.fade(ringOf(at, from, 10), ringOf(at, to, 10), strength)
}
export const lampPool = (glow: SoftGround, at: Vec2, reach: number, strength: number): void => {
  glow.fade(ringOf(at, 0.01, 28), ringOf(at, reach, 28), strength, [1, 0.62, 0.28])
}

/** A soft ball of light round each lamp. One draw call for all of them. */
export function addHalos(kit: Kit, spots: { x: number; y: number; z: number }[], size: number, colour: string, strength: number): void {
  const image = document.createElement('canvas')
  image.width = image.height = 64
  const pen = image.getContext('2d')!, soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [at, level] of [[0, 255], [0.08, 140], [0.2, 62], [0.36, 26], [0.55, 9], [0.78, 2], [1, 0]] as const) soft.addColorStop(at, `rgb(${level}, ${level}, ${level})`)
  pen.fillStyle = soft
  pen.fillRect(0, 0, 64, 64)
  const map = kit.own(new CanvasTexture(image))
  const shape = kit.own(new BufferGeometry().setFromPoints(spots.map((s) => new Vector3(s.x, s.y, s.z))))
  const halos = new Points(shape, kit.own(new PointsMaterial({ map, color: colour, size, transparent: true, opacity: strength, depthWrite: false, blending: AdditiveBlending, fog: false })))
  halos.name = 'halos'
  halos.renderOrder = 4
  kit.root.add(halos)
}
