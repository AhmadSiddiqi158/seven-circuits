// The Back button of a phone or browser goes up one screen instead of leaving the app.
// Each screen has a depth: 0 the start, 1 a journey's map, 2 anything opened from the map.

export type Past = Pick<History, 'state' | 'pushState' | 'go'>
export type Back = {
  /** Call when a screen opens. `up` shows the screen above it when Back is pressed. */
  at(depth: number, up?: () => void): void
  /** Call when the browser has moved in its history. */
  moved(): void
}

export function createBack(past: Past): Back {
  const placed = (): number => (past.state as { depth?: number } | null)?.depth ?? 0
  let depth = placed()                                              // more than 0 after a reload
  let up: (() => void) | undefined

  return {
    at(next, goUp) {
      const before = depth
      depth = next                                                  // first, so that our own move below is not taken for a press
      up = goUp
      for (let d = before + 1; d <= next; d++) past.pushState({ depth: d }, '')
      if (next < before) past.go(next - before)
    },
    moved() {
      const now = placed()
      if (now === depth) return
      if (now > depth) return past.go(depth - now)                  // Forward has nothing to show
      depth = now
      up?.()
    },
  }
}
