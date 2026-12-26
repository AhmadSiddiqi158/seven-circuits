// One polite live region for goals, counts and hints.
import { h } from './dom.ts'

export type Live = { el: HTMLElement; announce(text: string): void; hold(on: boolean): void }

export function createLive(): Live {
  const el = h('div', { class: 'visually-hidden', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' })
  let waiting: string[] = []
  let held = false
  let queued = false
  const flush = (): void => {
    queued = false
    if (held || waiting.length === 0) return
    const text = waiting.join(' ')
    waiting = []
    // A repeated message must still count as a change.
    el.textContent = el.textContent === text ? `${text}\u00a0` : text
  }
  const schedule = (): void => { if (!queued) { queued = true; queueMicrotask(flush) } }
  return {
    el,
    announce(text) {
      if (!waiting.includes(text)) waiting.push(/[.!?]$/.test(text) ? text : `${text}.`)
      schedule()
    },
    // Behind an open pop-up the region is inert, so its messages wait until the pop-up closes.
    hold(on) { held = on; if (!on) schedule() },
  }
}
