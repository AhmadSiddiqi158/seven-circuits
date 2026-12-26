export const STEP = 1 / 60
const MAX_STEPS = 5

export interface Loop {
  start(): void
  pause(): void
  resume(): void
  readonly running: boolean
  /** Advances the game by exact time, paused or not, then draws once. For tests. */
  step(ms: number): void
  dispose(): void
}

type Options = {
  update(dt: number): void
  /** `alpha` is how far the present is between the last two steps; `dt` is real seconds since the last drawing. */
  render(alpha: number, dt: number): void
}

export function createLoop({ update, render }: Options): Loop {
  let frame = 0, last = 0, owed = 0
  let started = false, paused = false
  const running = (): boolean => started && !paused && !document.hidden

  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick)
    const dt = Math.min((now - last) / 1000, 0.25)
    last = now
    owed += dt
    let steps = 0
    while (owed >= STEP && steps < MAX_STEPS) {
      update(STEP)
      owed -= STEP
      steps++
    }
    if (steps === MAX_STEPS) owed = 0 // too slow to catch up: slow the game instead of freezing it
    render(owed / STEP, dt)
  }
  const refresh = (): void => {
    cancelAnimationFrame(frame)
    frame = 0
    if (!running()) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange', refresh)

  return {
    start() { started = true; refresh() },
    pause() { paused = true; refresh() },
    resume() { paused = false; refresh() },
    get running() { return running() },
    step(ms) {
      owed += ms / 1000
      while (owed >= STEP - 1e-9) {
        update(STEP)
        owed = Math.max(0, owed - STEP)
      }
      render(owed / STEP, ms / 1000)
    },
    dispose() {
      started = false
      refresh()
      document.removeEventListener('visibilitychange', refresh)
    },
  }
}
