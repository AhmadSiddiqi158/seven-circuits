// What the play screen and the text page share: events, announcements, and one dua pop-up at a time.
import type { DuaRef, HudEvent } from '../types.ts'
import { openDua, type Popup } from './dua.ts'
import { createLive } from './live.ts'

export type HudCore = ReturnType<typeof createHudCore>

export function createHudCore(host: HTMLElement, root: HTMLElement) {
  const handlers = new Map<HudEvent, Set<() => void>>()
  const live = createLive()
  root.append(live.el)
  let popup: Popup | null = null
  let last: Promise<void> = Promise.resolve()
  let disposed = false

  const show = async (ref: DuaRef): Promise<void> => {
    if (disposed) return
    live.hold(true)
    popup = openDua(host, ref)
    await popup.closed
    popup = null
    live.hold(false)
  }

  return {
    announce: live.announce,
    emit(event: HudEvent): void { handlers.get(event)?.forEach((handler) => handler()) },
    on(event: HudEvent, handler: () => void): () => void {
      const set = handlers.get(event) ?? new Set()
      handlers.set(event, set.add(handler))
      return () => { set.delete(handler) }
    },
    /** Two at once are shown one after the other. */
    showFull(ref: DuaRef): Promise<void> { return (last = last.then(() => show(ref))) },
    dispose(): void {
      disposed = true
      handlers.clear()
      popup?.dispose()
      root.remove()
    },
  }
}
