export type QualityStep = 'pixelRatio' | 'shadows' | 'crowd'

const WINDOW = 90          // frames per check
const SLOW = 1 / 45        // seconds per frame
const SETTLE = 60          // frames ignored after a change, while the browser catches up

/** Watches frame times and names the next thing to give up. It never goes back up, so the picture does not flicker. */
export function createQualityMonitor(give: (step: QualityStep) => void, ratioSteps = 2) {
  const plan: QualityStep[] = [...Array<QualityStep>(ratioSteps).fill('pixelRatio'), 'shadows', 'crowd', 'crowd']
  let frames = -SETTLE, total = 0
  return {
    frame(dt: number): void {
      if (dt > 0.25 || plan.length === 0) return // a hidden tab or a loading pause, not slow drawing
      if (++frames <= 0) return
      total += dt
      if (frames < WINDOW) return
      const slow = total / frames > SLOW
      frames = 0
      total = 0
      if (!slow) return
      frames = -SETTLE
      give(plan.shift()!)
    },
  }
}
