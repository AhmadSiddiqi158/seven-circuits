// The film's options, in the same sheet as the other settings.
import type { FilmSettings, Screen, WatchProps } from './contract.ts'
import { button, h, s, uid } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { figure } from './people.ts'
import { choice } from './settings.ts'
import { PILGRIMS } from './text.ts'

export const SPEED_NAMES: Record<FilmSettings['speed'], string> = { slower: 'Slower', normal: 'Normal', faster: 'Faster' }

type Now = Pick<WatchProps, 'pilgrim' | 'film' | 'arabicSize'>
type Actions = { onChange: WatchProps['onSettings']; onAgain(): void; onText(): void; onClose(): void }

export function showWatchOptions(host: HTMLElement, now: Now, { onChange, onAgain, onText, onClose }: Actions): Screen {
  const heading = dialogTitle('Options')
  const about = uid('wait')
  const portrait = (id: (typeof PILGRIMS)[number]['id']): Node =>
    s('svg', { class: 'portrait', viewBox: '-34 -206 68 90', 'aria-hidden': 'true', focusable: 'false' }, s('g', { transform: id === 'sami' || id === 'hana' ? 'translate(0 -50)' : '' }, figure(id)))
  return openModal(host, { className: 'sheet watch-options', title: heading, onEscape: onClose },
    h('div', { class: 'modal-scroll' }, heading,
      choice<FilmSettings['speed']>('Speed', [['slower', 'Slower'], ['normal', 'Normal'], ['faster', 'Faster']], now.film.speed, (speed) => onChange({ speed })),
      h('div', { class: 'setting' },
        h('label', { class: 'switch' }, h('span', {}, 'Wait at each dua'),
          h('input', { type: 'checkbox', role: 'switch', checked: now.film.wait, 'aria-describedby': about, change: (e) => onChange({ wait: (e.target as HTMLInputElement).checked }) })),
        h('p', { class: 'small soft', id: about }, 'The film stops at each dua until you press Go on.')),
      h('div', { class: 'portraits' }, choice('Pilgrim', PILGRIMS.map((p): [typeof p.id, string, Node] => [p.id, p.name, portrait(p.id)]), now.pilgrim, (pilgrim) => onChange({ pilgrim }), 'Only for the film.')),
      choice<WatchProps['arabicSize']>('Arabic size', [['standard', 'Standard'], ['large', 'Large']], now.arabicSize, (arabicSize) => onChange({ arabicSize })),
      h('div', { class: 'stack setting' }, button('Start again', onAgain), button('Read it as text', onText))),
    h('div', { class: 'modal-foot' }, button('Back to the film', onClose, 'btn-main')))
}
