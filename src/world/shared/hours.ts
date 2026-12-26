// How lamps, covered rooms and floors look at each hour. The sun and sky belong to src/engine/renderer.ts.
import type { PlaceOptions } from '../../types.ts'

export type Hour = {
  /** 0 when the lamps are off, 1 at night. */
  lamps: number
  /** Tint of covered rooms seen from outside, which the sun does not reach. */
  interior: string
  /** Colour of lamp glass and lit windows. */
  lampGlass: string
  windows: string
  /** Light the pale floor gives back by itself, for floodlit courtyards. */
  floorGlow: number
}

export const HOURS: Record<PlaceOptions['time'], Hour> = {
  day: {
    lamps: 0, interior: '#fbf3e6', lampGlass: '#fbf3e0', windows: '#7f929c', floorGlow: 0.05,
  },
  dusk: {
    lamps: 0.7, interior: '#ffc987', lampGlass: '#ffe2a6', windows: '#ffc878', floorGlow: 0.2,
  },
  night: {
    lamps: 1, interior: '#ffc272', lampGlass: '#ffe9b8', windows: '#f3b765', floorGlow: 0.42,
  },
  dawn: {
    lamps: 0.5, interior: '#f5c79a', lampGlass: '#ffe6bd', windows: '#e8b98a', floorGlow: 0.08,
  },
}
