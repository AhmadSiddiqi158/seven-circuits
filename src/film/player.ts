// The clock of a film: play, pause, skip and seek. No drawing here.
import { begun, type Cut, type Timeline } from './film.ts'

export const SPEEDS = [0.75, 1, 1.5] as const
/** Going back within this many seconds of a step's beginning goes to the step before it. */
const RESTART = 3

export function createPlayer({ cuts, seconds, steps }: Timeline, from = 0) {
  let time = 0, playing = false, speed = 1
  const player = {
    get time() { return time },
    get playing() { return playing },
    get speed() { return speed },
    get ended() { return time >= seconds },
    get index() { return Math.max(0, begun(cuts, (c) => c.start, time)) },
    get cut(): Cut { return cuts[player.index]! },
    /** Seconds since the shot began. */
    get within() { return Math.min(time - player.cut.start, player.cut.seconds) },
    get step() { return Math.max(0, begun(steps, (s) => s.start, time)) },

    play() { if (player.ended) time = 0; playing = true },
    pause() { playing = false },
    setSpeed(next: number) { speed = next },
    seek(to: number) { time = Math.min(seconds, Math.max(0, to)) },
    next() {
      const step = steps[player.step + 1]
      if (step) time = step.start
      else { time = seconds; playing = false }
    },
    back() {
      const now = player.step
      const again = player.ended || time - steps[now]!.start > RESTART || now === 0
      time = steps[again ? now : now - 1]!.start
    },
    /** Moves time on. Stops by itself at the end. */
    tick(dt: number) {
      if (!playing) return
      time = Math.min(seconds, time + dt * speed)
      if (time >= seconds) playing = false
    },
  }
  player.seek(from)
  return player
}
export type Player = ReturnType<typeof createPlayer>
