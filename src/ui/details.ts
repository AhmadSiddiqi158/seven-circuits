// "More detail": sources, school differences and notes, always ending with the two reminders.
import { content } from '../content/index.ts'
import type { StepText } from '../types.ts'
import { button, h, type Child } from './dom.ts'
import { icon } from './icons.ts'
import { ASK_SCHOLAR, DETAIL_ONLY, NOT_REVIEWED, initialsIn, stepRows, type Row } from './text.ts'

export function rowList(rows: Row[]): HTMLElement {
  const initials = initialsIn(rows)
  return h('div', { class: 'details-body' },
    h('dl', {}, ...rows.flatMap((row) => [h('dt', {}, row.label), h('dd', {}, row.text)])),
    initials.length > 0 && h('p', { class: 'small soft' }, initials.map((row) => `${row.label}: ${row.text}.`).join(' ')),
    h('p', { class: 'small soft' }, `${NOT_REVIEWED} ${ASK_SCHOLAR}`))
}

/** Buttons that open a dua again. */
export const duaButtons = (ids: string[], open: (id: string) => void): HTMLElement =>
  h('ul', { class: 'dua-list' }, ...ids.map((id) =>
    h('li', {}, button([icon('book'), h('span', {}, content.duas[id]?.title ?? id)], () => open(id), 'btn-row'))))

export function stepDetails(step: StepText, open: (id: string) => void): Child[] {
  const extra = step.duas.filter((id) => DETAIL_ONLY.includes(id))
  return [extra.length > 0 && duaButtons(extra, open), rowList(stepRows(step))]
}

export const disclosure = (label: string, ...children: Child[]): HTMLElement =>
  h('details', { class: 'more' }, h('summary', {}, h('span', {}, label), icon('down')), ...children)
