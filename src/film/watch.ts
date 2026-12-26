// Runs a film: moves its clock, shows each shot in 3D, and tells the screen what to write.
import { createLoop } from '../engine/loop.ts'
import type { WatchScreen } from '../ui/contract.ts'
import type { PilgrimId } from '../types.ts'
import { latest, setOf, type Timeline } from './film.ts'
import { createPlayer, type Player } from './player.ts'
import type { FilmStage } from './stage.ts'

const FADE = 250                                                    // milliseconds the picture is covered before the place changes
const TELL = 0.2                                                    // seconds between updates of the progress bar
const LATE = 500                                                    // milliseconds before saying that a place is slow

type Options = {
  timeline: Timeline
  from: number                                                      // seconds
  stage: FilmStage
  screen: WatchScreen
  calm(): boolean
  /** The viewer asked the film to stop at each dua. */
  wait(): boolean
  onEnd(): void
  /** The picture failed: the rest is told in words. */
  onFailed(error: unknown): void
}

export function createWatch({ timeline, from, stage, screen, calm, wait, onEnd, onFailed }: Options) {
  const player: Player = createPlayer(timeline, from)
  const awake = keepAwake()
  let shown = -1, entering = 0, loading = false, closed = false
  let held = false, passed = -1                                     // stopped at a dua; the shot whose stop is over
  let scrolls = false
  let moved = 0, told = 0

  async function enter(index: number): Promise<void> {
    const cut = timeline.cuts[index]!
    const before = timeline.cuts[shown]?.shot
    const mine = ++entering
    shown = index
    screen.shot(cut)
    loading = true
    const slow = setTimeout(() => { if (mine === entering) screen.waiting(true) }, LATE)
    const travels = !before || setOf(before) !== setOf(cut.shot)
    try {
      if (travels) await stage.prepare(cut.shot, before)            // the last picture stays until the place is ready
      if (mine !== entering) return
      if (travels && before && !calm()) {
        screen.cover(true)
        await new Promise((done) => setTimeout(done, FADE))
        if (mine !== entering) return
      }
      await stage.show(cut, player.within)
      if (mine !== entering) return
      stage.draw(player.within, 0)
      screen.cover(false)
      const next = timeline.cuts.slice(index + 1).find((c) => setOf(c.shot) !== setOf(cut.shot))
      if (next) void stage.prepare(next.shot, cut.shot).catch(() => {}) // a real failure shows when its turn comes
    } catch (error) {
      if (mine === entering && !closed) onFailed(error)
    } finally {
      clearTimeout(slow)
      if (mine === entering) { loading = false; screen.waiting(false) }
    }
  }
  function tell(): void {
    told = 0
    const { time, speed, ended, step, cut, within } = player
    const { count } = cut.shot
    const playing = player.playing && !held
    awake.want(playing)
    screen.time({ seconds: time, playing, speed, ended, held, step, count: count ? { label: count.label, total: count.total, done: latest(count.done, within) ?? 0 } : null })
  }
  /** After any jump in time. */
  function arrive(): void {
    held = false
    passed = -1
    if (player.ended) { tell(); return onEnd() }
    void enter(player.index)
    tell()
  }

  const loop = createLoop({
    update(dt) {
      if (loading || held || !player.playing) return
      const was = player.time, { cut, index } = player
      player.tick(dt)
      const over = cut.start + cut.seconds
      if ((player.index !== index || player.time >= over) && cut.words.dua && passed !== index && (wait() || scrolls)) {
        player.seek(over - 0.001)
        held = true
        passed = index
        tell()
      }
      moved += player.time - was
      told += dt
      if (player.ended) { tell(); onEnd() } else if (player.index !== shown) { void enter(player.index); tell() } else if (told >= TELL) tell()
    },
    render(_, dt) {
      if (!loading && moved > 0) stage.draw(player.within, moved, dt)
      moved = 0
    },
  })
  const redraw = (): void => { if (!loading) stage.redraw() }
  const resized = new ResizeObserver(() => stage.redraw())           // the browser has just emptied the picture, even while a place loads
  resized.observe(document.body)
  const pause = (): void => { player.pause(); tell() }
  const hidden = (): void => { if (document.hidden) pause() }       // and stays paused, so nothing is missed
  document.addEventListener('visibilitychange', hidden)

  player.play()
  arrive()
  loop.start()

  return {
    player, pause,
    toggle() {
      if (held) { held = false; player.play(); return tell() }      // "Go on"
      if (player.playing) return pause()
      player.play()
      if (player.index !== shown) arrive(); else tell()
    },
    next() { player.next(); arrive() },
    back() { player.back(); arrive() },
    seek(seconds: number) { player.seek(seconds); arrive() },
    speed(times: number) { player.setSpeed(times); tell() },
    setPilgrim(id: PilgrimId) { stage.setPilgrim(id) },
    layout(next: { top: number; bottom: number; right: number; scrolls: boolean }) {
      scrolls = next.scrolls
      stage.setCover(next)
      redraw()
    },
    /** For tests: moves the film by hand. */
    step: (ms: number) => loop.step(ms),
    dispose() {
      closed = true
      entering++
      document.removeEventListener('visibilitychange', hidden)
      resized.disconnect()
      loop.dispose()
      awake.want(false)
      stage.dispose()
    },
  }
}
export type Watch = ReturnType<typeof createWatch>

/** Nobody touches the screen during a film, so most phones would switch it off. */
function keepAwake() {
  let wanted = false
  let lock: WakeLockSentinel | null = null
  let asked = 0                                                     // only the answer to the last request counts
  return {
    want(on: boolean): void {
      if (on === wanted) return
      wanted = on
      const mine = ++asked
      if (!on) { void lock?.release().catch(() => {}); lock = null; return }
      void navigator.wakeLock?.request('screen').then((got) => { if (mine === asked) lock = got; else void got.release() }).catch(() => {}) // refused: carry on without it
    },
  }
}
