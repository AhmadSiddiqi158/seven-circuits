// The cards of the optional extras: someone to meet, and a place to look closer at.
import type { Line, Meeting, Sight } from '../types.ts'
import { button, fill, h, type Child } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { icon } from './icons.ts'
import { salmaFace } from './people.ts'

const spokenBy = (lines: readonly Line[], several: boolean): Child[] =>
  lines.map((line) => h('p', { class: 'speech' }, several && h('strong', {}, `${line.who}: `), line.says))

/**
 * A short talk with at most one question. Nothing marks a wrong answer or points at the right one: the question only
 * comes back with Salma's hint. `again`: they were met before, so they say their last words.
 */
export function showMeeting(host: HTMLElement, meeting: Meeting, again: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    const { ask } = meeting
    const several = / and /.test(meeting.who)
    const heading = dialogTitle(meeting.who)
    const body = h('div', { class: 'card-body' })
    const foot = h('div', { class: 'modal-foot' })
    let finished = false
    const close = (): void => { modal.dispose(); resolve(finished) }

    /** Their words are over, so closing in any way counts as a finished talk. */
    const over = (...children: Child[]): void => {
      finished = true
      fill(body, ...children)
      fill(foot, button('Go on', close, 'btn-main'))
    }
    const question = (hint: boolean): void => {
      if (!ask) return
      const advice = hint && h('div', { class: 'ask-hint', tabindex: -1 }, salmaFace(true), h('p', {}, ask.hint))
      fill(body, ...spokenBy(meeting.says, several), advice, h('h3', {}, ask.question),
        h('div', { class: 'stack' }, ...ask.answers.map(({ text, right }) => button(text, right ? answered : () => question(true)))))
      if (advice) advice.focus()
    }
    const answered = (): void => {
      const right = h('p', { class: 'right-answer', tabindex: -1 }, icon('tick'), h('span', {}, ask!.right))
      over(right, ...spokenBy(meeting.end, several))
      right.focus()
    }

    if (again) over(...spokenBy(meeting.end, several))
    else if (!ask) over(...spokenBy([...meeting.says, ...meeting.end], several))
    else {
      question(false)
      fill(foot, button('Not now', close, 'btn-link'))
    }
    const modal = openModal(host, { className: 'sheet card', title: heading, onEscape: close }, h('div', { class: 'modal-scroll' }, heading, body), foot)
  })
}

export function showSight(host: HTMLElement, sight: Sight): Promise<void> {
  return new Promise((resolve) => {
    const heading = dialogTitle(sight.title)
    const close = (): void => { modal.dispose(); resolve() }
    const modal = openModal(host, { className: 'sheet card', title: heading, onEscape: close },
      h('div', { class: 'modal-scroll' }, h('div', { class: 'sight-name' }, icon('eye'), heading), h('p', {}, sight.text), h('p', { class: 'small soft' }, sight.source)),
      h('div', { class: 'modal-foot' }, button('Go on', close, 'btn-main')))
  })
}
