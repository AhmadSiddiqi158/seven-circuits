// Test controls for development only. Production builds never include this file.
import type { Controller } from '../journey/controller.ts'
import type { Watch } from '../film/watch.ts'
import type { Game } from '../game.ts'
import type { InputFrame, JourneyId, PilgrimId } from '../types.ts'

type App = {
  controller(): Controller | null; game(): Game | null
  play(journey: JourneyId, stepId: string, asText: boolean, how?: { fresh?: boolean }): Promise<void>
  intro(journey: JourneyId, stepId: string): void
  complete(journey: JourneyId): void
  watch(journey: JourneyId, stepId?: string, at?: number): void
  film(): Watch | null
  choose(pilgrim: PilgrimId): void
}

export function installHooks(app: App): void {
  const hooks = {
    state() {
      const c = app.controller()
      return c?.ready ? {
        act: c.current.id, kind: c.current.rite.kind, done: c.state.done, total: c.state.total, complete: c.state.complete,
        target: c.state.target ?? null, goal: c.target(), blocked: c.blocked, position: app.game()?.position() ?? null,
      } : null
    },
    async goTo(journey: JourneyId, stepId: string, pilgrim: PilgrimId = 'tariq', asText = false) { app.choose(pilgrim); await app.play(journey, stepId, asText, { fresh: true }) },
    intro: app.intro, complete: app.complete, watch: app.watch, film: app.film,
    teleport: (x: number, z: number) => app.game()?.teleport({ x, z }),
    pause: () => app.game()?.manual(true), resume: () => app.game()?.manual(false),
    step: (ms: number) => app.game()?.step(ms),
    input: (frame: Partial<InputFrame> | null) => app.game()?.override(frame),
    doNext: () => app.controller()?.doNext(), act: () => app.controller()?.act(),
    info: () => app.game()?.info(), loseContext: () => app.game()?.loseContext(),
  }
  Object.assign(window, { __game: hooks })
}
