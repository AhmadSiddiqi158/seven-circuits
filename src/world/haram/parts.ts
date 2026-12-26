// The batches every part of the mosque paints into. One batch becomes one mesh.
import { MeshLambertMaterial } from 'three'
import type { PlaceOptions } from '../../types.ts'
import type { Hour } from '../shared/hours.ts'
import { glowInOwnColour, type Batch, type Kit } from '../shared/kit.ts'
import type { SoftGround } from '../shared/shapes.ts'

export type Parts = {
  kit: Kit; hour: Hour; fine: boolean
  cloth: string                // black at this hour, balanced against the colour of the light
  stone: Batch                 // near buildings, casts no shadow
  solid: Batch                 // stone that stands in the courtyard and casts one
  metal: Batch
  interior: Batch              // covered rooms: painted light, the sun does not reach them
  lamps: Batch
  ground: Batch                // thin inlays and carpets just above the floor
  far: Batch
  shade: SoftGround
  glow: SoftGround
}

/** After dark the walls are washed by lamps this scene does not simulate one by one. `wash` says how strongly. */
export const buildingStone = (hour: Hour, wash = 0.2): MeshLambertMaterial => glowInOwnColour(new MeshLambertMaterial({
  vertexColors: true, emissive: hour.lamps ? '#ffd9ad' : '#fff6ea', emissiveIntensity: 0.24 + hour.lamps * wash,
}))

/** The renderer's tone mapping deepens dark colours and any tint in them, so the cloth is tuned for each hour. */
export const CLOTH: Record<PlaceOptions['time'], string> = { day: '#27282b', dawn: '#262930', dusk: '#282a2f', night: '#2f2c2b' }

export const COLOURS = {
  marble: '#f6f5f2', marbleTrim: '#e9e6df', marbleDeep: '#d8d2c8', warm: '#cfa184',
  joint: '#dcd8d0', inlay: '#cfc0a6', line: '#c0b49f',
  dome: '#dbe3e4', gold: '#e2b440', goldDeep: '#a97f22', silver: '#a9b2bb',
  rope: '#8c2f3c', brass: '#c49b4a', green: '#2fa36b',
  carpet: '#94494d', carpetLine: '#d9bd8e',
} as const
