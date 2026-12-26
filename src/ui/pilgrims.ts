import type { PilgrimId } from '../types.ts'
import type { PilgrimProps, Screen } from './contract.ts'
import { button, h, mount, s, title, uid } from './dom.ts'
import { iconButton } from './icons.ts'
import { figure } from './people.ts'
import { PILGRIMS } from './text.ts'

/** The four stand together on the woven road. The chosen one gets the same ring that marks a goal in the game. */
export function showPilgrims(host: HTMLElement, props: PilgrimProps): Screen {
  let chosen: PilgrimId | null = props.current
  const group = uid('pilgrim')
  const warning = h('p', { class: 'form-error', id: uid('warning'), role: 'alert' })
  const inputs = PILGRIMS.map(({ id }) => h('input', {
    type: 'radio', name: group, value: id, checked: id === chosen, 'aria-describedby': warning.id,
    change: () => { chosen = id; warning.textContent = '' },
  }))
  const options = PILGRIMS.map(({ id, name, who }, i) => h('label', { class: 'pilgrim' }, inputs[i],
    s('svg', { viewBox: '-46 -212 92 226', 'aria-hidden': 'true', focusable: 'false' },
      s('ellipse', { class: 'pilgrim-ring', cx: 0, cy: 0, rx: 40, ry: 9 }), figure(id)),
    h('span', { class: 'pilgrim-name' }, name, h('span', { class: 'visually-hidden' }, ', ')), h('span', { class: 'pilgrim-who' }, who)))

  return mount(host, h('main', { class: 'screen choose' },
    h('div', { class: 'bar' }, iconButton('back', 'Back', props.onBack)),
    h('div', { class: 'choose-body' },
      title('Who will you walk as?'),
      h('fieldset', { class: 'line-up' }, h('legend', { class: 'visually-hidden' }, 'Choose a pilgrim'), ...options),
      h('p', { class: 'soft choose-note' }, 'Some instructions differ for men and women.'),
      warning,
      button('Begin', () => {
        if (chosen) return props.onBegin(chosen)
        warning.textContent = 'Choose a pilgrim first.'
        inputs[0]?.focus()
      }, 'btn-main'))))
}
