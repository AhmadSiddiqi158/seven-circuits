import { step } from '../content/index.ts'
import type { MenuProps, Screen } from './contract.ts'
import { showAbout } from './about.ts'
import { button, h } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { stepDetails } from './details.ts'
import { openDua } from './dua.ts'
import { icon } from './icons.ts'
import { tidy } from './text.ts'

export function showMenu(host: HTMLElement, props: MenuProps): Screen {
  const info = step(props.stepId)
  const heading = dialogTitle(info.title)
  const about = (): void => { const page = showAbout(host, () => page.dispose()) }
  // On a phone the play screen has no Map button, so the map comes first here, in plain rows.
  const phone = matchMedia('(max-width: 43.99rem), (max-height: 30rem)').matches
  const map = button([icon('map'), 'Map'], props.onMap)
  const other = (!props.inWords || props.canWalk) && button([phone && icon('next'), props.inWords ? 'Walk it myself' : 'Do this step for me'], props.onText)
  const again = button([phone && icon('again'), 'Restart this step'], props.onRestart)
  const settings = button([icon('settings'), 'Settings'], props.onSettings)
  return openModal(host, { className: 'menu', title: heading, onEscape: props.onClose },
    heading,
    phone && props.said && h('p', { class: 'small soft' }, `Salma said: ${props.said}`),
    button('Keep going', props.onClose, 'btn-main'),
    ...(phone ? [h('div', { class: 'menu-rows' }, map, other, again, settings)] : [other, again, map, settings]),
    h('div', { class: 'menu-links' },
      h('button', { class: 'btn-text', click: () => moreDetail(host, props.stepId) }, 'More detail'),
      h('button', { class: 'btn-text', click: about }, 'About')))
}

function moreDetail(host: HTMLElement, stepId: string): void {
  const info = step(stepId)
  const heading = dialogTitle(info.title)
  const close = (): void => modal.dispose()
  const modal = openModal(host, { className: 'sheet', title: heading, onEscape: close },
    h('div', { class: 'modal-scroll', tabindex: 0, role: 'group', 'aria-label': info.title }, heading,
      h('p', {}, tidy(info.do)), ...stepDetails(info, (id) => void openDua(host, { dua: id }, 'Close'))),
    h('div', { class: 'modal-foot' }, button('Close', close, 'btn-main')))
}
