// The woven band: one panel is woven for each circuit, length, pebble or step. Bare threads are still to come.
import { h } from './dom.ts'
import { countText } from './text.ts'

export type Band = { el: HTMLElement; set(done: number, total: number): void }

/** Always shown with the count in words beside it, so the drawing itself is silent. */
export function createBand(done = 0, total = 0): Band {
  const el = h('div', { class: 'band', 'aria-hidden': 'true' })
  let shown = -1
  const set = (nowDone: number, nowTotal: number): void => {
    if (el.childElementCount !== nowTotal) {
      el.replaceChildren(...Array.from({ length: nowTotal }, () => h('span')))
      shown = -1
    }
    Array.from(el.children).forEach((panel, i) => {
      panel.classList.toggle('woven', i < nowDone)
      panel.classList.toggle('new', shown >= 0 && i >= shown && i < nowDone)
    })
    shown = nowDone
  }
  set(done, total)
  return { el, set }
}

/** A band with its count beneath, for pages. */
export const countedBand = (done: number, total: number, unit: string): HTMLElement =>
  h('div', { class: 'counted' }, createBand(done, total).el, h('p', { class: 'soft' }, countText(done, total).replace(' done', ` ${unit} done`)))
