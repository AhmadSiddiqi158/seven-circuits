// The tawaf dial: seven woven segments, an arc for the present circuit and a dot for the pilgrim, seen from above the gate.
import { h, s } from './dom.ts'
import { circuitText, dialPoint } from './text.ts'

type DialState = { done: number; total: number; turn: number; marks: { label: string; turn: number }[] }
export type Dial = { el: HTMLElement; set(dial: DialState | null): void }

const at = (turn: number, radius: number): string => {
  const p = dialPoint(turn, radius)
  return `${p.x.toFixed(2)} ${p.y.toFixed(2)}`
}
/** Anticlockwise arc from one turn to another. */
const arc = (from: number, to: number, r: number): string =>
  `M${at(from, r)}A${r} ${r} 0 ${to - from > 0.5 ? 1 : 0} 0 ${at(to, r)}`

export function createDial(): Dial {
  const segments = s('g', { class: 'dial-segments' })
  const present = s('path', { class: 'dial-present' })
  const marks = s('g')
  const dot = s('circle', { class: 'dial-dot', r: 5.5 })
  const picture = s('svg', { viewBox: '-48 -48 96 96', 'aria-hidden': 'true', focusable: 'false' },
    segments, s('circle', { class: 'dial-track', r: 28 }), present,
    s('path', { class: 'dial-house', d: 'M-9 -11H9V11H-9z' }), marks, dot)
  const name = h('strong', {})
  const legend = h('span', { class: 'dial-legend' })
  const el = h('div', { class: 'dial', hidden: true }, picture, h('div', { class: 'dial-text' }, name, legend))
  let key = ''

  return {
    el,
    set(dial) {
      el.hidden = dial === null
      if (!dial) return
      const { done, total, turn } = dial
      const next = JSON.stringify([done, total, dial.marks])
      if (next !== key) {
        key = next
        const gap = 0.012
        segments.replaceChildren(...Array.from({ length: total }, (_, i) =>
          s('path', { d: arc(i / total + gap, (i + 1) / total - gap, 41), class: i < done ? 'woven' : '' })))
        const shape = (i: number): string => (i === 0 ? 'M0 -6L6 0L0 6L-6 0z' : 'M-4.500 -4.500H4.500V4.500H-4.500z')
        marks.replaceChildren(...dial.marks.map((m, i) => {
          const p = dialPoint(m.turn, 28)
          return s('path', { d: shape(i), class: `dial-mark m${i}`, transform: `translate(${p.x} ${p.y})` })
        }))
        legend.replaceChildren(...dial.marks.map((m, i) => h('span', {},
          s('svg', { viewBox: '-7 -7 14 14', 'aria-hidden': 'true' }, s('path', { d: shape(i), class: `dial-mark m${i}` })), m.label)))
        name.textContent = circuitText(done, total)
      }
      const now = done >= total ? 0 : Math.min(Math.max(turn, 0), 0.999)
      present.setAttribute('d', now > 0.004 ? arc(0, now, 28) : '')
      const p = dialPoint(now, 28)
      dot.setAttribute('cx', p.x.toFixed(2))
      dot.setAttribute('cy', p.y.toFixed(2))
    },
  }
}
