// Counts tawaf circuits from the pilgrim's position. No 3D or browser code here.

export const TAWAF_CIRCUITS = 7
const FULL = Math.PI * 2

/** Angle around the Kaaba in radians, growing anticlockwise as seen from above (y up, z towards the viewer). */
export const angleAt = (x: number, z: number): number => Math.atan2(-z, x)

const wrap = (a: number): number => {
  const r = (((a + Math.PI) % FULL) + FULL) % FULL
  return r - Math.PI
}

export interface CircuitState {
  readonly count: number
  /** Signed angle travelled from the start line in the current circuit. Negative means behind the line. */
  readonly progress: number
  readonly angle: number
  /** Net clockwise travel since the last anticlockwise step, used for the "turn around" hint. */
  readonly backwards: number
}

export function startCircuits(angle: number, lineAngle: number): CircuitState {
  return { count: 0, progress: wrap(angle - lineAngle), angle, backwards: 0 }
}

/**
 * Moves the count on to a new angle. A circuit counts only when the pilgrim has gone a full turn
 * anticlockwise from the line, so jitter, turning back and crossing the line repeatedly add nothing.
 * Call it at least once per half turn.
 */
export function advanceCircuits(state: CircuitState, angle: number, target = TAWAF_CIRCUITS): CircuitState {
  if (state.count >= target) return state
  const step = wrap(angle - state.angle)
  let progress = state.progress + step
  let count = state.count
  if (progress >= FULL) {
    progress -= FULL
    count += 1
  } else if (progress <= -FULL) {
    progress += FULL // a whole turn the wrong way brings you back to the line; it need not be undone
  }
  return { count, progress, angle, backwards: step < 0 ? state.backwards - step : 0 }
}
