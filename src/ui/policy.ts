// The privacy policy inside the iPhone app, so it can be read without the internet. Its words are in src/app-info.ts.
import { EMAIL, PAGES, POLICY, UPDATED } from '../app-info.ts'
import { button, h } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'

/** Opens the phone's own mail app. The address can also be copied. */
export const mailLink = (): HTMLElement => h('a', { class: 'mail', href: `mailto:${EMAIL}` }, EMAIL)

export function showPolicy(host: HTMLElement): void {
  const heading = dialogTitle('Privacy policy')
  const close = (): void => modal.dispose()
  const modal = openModal(host, { className: 'sheet', title: heading, onEscape: close },
    h('div', { class: 'modal-scroll', tabindex: 0, role: 'group', 'aria-label': 'Privacy policy' }, heading,
      ...POLICY.flatMap(({ heading: name, text, list }) => [
        name && h('h3', {}, name), ...text.map((line) => h('p', {}, line)), list && h('ul', {}, ...list.map((line) => h('li', {}, line))),
      ]),
      h('h3', {}, 'Questions'), h('p', {}, 'Write to ', mailLink(), '.'),
      PAGES && h('p', {}, h('a', { href: `${PAGES}/privacy.html`, target: '_blank' }, 'This policy on the web')),
      h('p', { class: 'small soft' }, `Last changed on ${UPDATED}.`)),
    h('div', { class: 'modal-foot' }, button('Close', close, 'btn-main')))
}
