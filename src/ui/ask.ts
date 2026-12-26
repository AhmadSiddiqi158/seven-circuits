import type { Choice } from './contract.ts'
import { h, uid } from './dom.ts'
import { salmaFace } from './people.ts'
import { dialogTitle, openModal } from './dialog.ts'

/**
 * Asks one question and gives back the id of the choice. Put the safest choice first: it takes the focus.
 * Escape picks the choice with the id "cancel", "keep" or "stay". Without one, the question waits for an answer
 * and every choice looks the same, so a question about the rites never points at its answer.
 * When the same question comes back after a wrong answer, its text is the hint, shown as Salma's advice.
 */
let lastTitle = ''

export function ask(host: HTMLElement, question: { title: string; text?: string; choices: Choice[] }): Promise<string> {
  return new Promise((resolve) => {
    const pick = (id: string): void => { modal.dispose(); resolve(id) }
    const wayOut = question.choices.find((c) => ['cancel', 'keep', 'stay'].includes(c.id))
    const heading = dialogTitle(question.title)
    const again = !wayOut && question.title === lastTitle
    lastTitle = question.title
    const text = question.text ? h('div', { id: uid('ask'), class: again ? 'ask-hint' : '' }, again && salmaFace(true), h('p', {}, question.text)) : null
    const buttons = question.choices.map((c, i) => h('button', { class: `btn choice ${wayOut && i === 0 ? 'btn-main' : ''}`, click: () => pick(c.id) },
      h('span', {}, c.label), c.detail && h('span', { class: 'choice-detail' }, c.detail)))
    const modal = openModal(host, { className: 'ask', title: heading, focus: buttons[0], onEscape: () => { if (wayOut) pick(wayOut.id) } },
      heading, text, ...buttons)
    if (text) modal.el.setAttribute('aria-describedby', text.id)
  })
}
