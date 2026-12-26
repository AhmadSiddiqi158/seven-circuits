import { QURAN_TEXT } from '../content/index.ts'
import type { Screen } from './contract.ts'
import { button, h } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { mailLink, showPolicy } from './policy.ts'
import { IN_APP, KEPT } from '../platform.ts'

export function showAbout(host: HTMLElement, onClose: () => void): Screen {
  const heading = dialogTitle('About Seven Circuits')
  const list = (...items: string[]): HTMLElement => h('ul', {}, ...items.map((item) => h('li', {}, item)))
  return openModal(host, { className: 'sheet', title: heading, onEscape: onClose },
    h('div', { class: 'modal-scroll', tabindex: 0, role: 'group', 'aria-label': 'About Seven Circuits' }, heading,
      h('p', { class: 'notice' }, 'Compiled from the Quran and authentic hadith, with sources. It has not been reviewed by a scholar. For questions about your own Umrah or Hajj, ask one you trust.'),
      h('p', {}, 'This is a learning aid, not a ruling. Check your plans with a scholar before you travel.'),
      h('p', {}, 'Permits, dates and places change. Check them on Nusuk, the official Saudi service for pilgrims.'),
      h('h3', {}, 'Where the content comes from'),
      list('Sunni practice, from the Quran and authentic hadith. The main thread is Jabir’s account of the Prophet’s ﷺ farewell Hajj, Sahih Muslim 1218.',
        'Each dua and step names its source under “More detail”.',
        'What the four schools say comes mostly from summaries, and still needs to be confirmed.',
        'The films leave out some details. Each film ends with a list of them.',
        'The English meanings are plain paraphrases, not a published translation.'),
      h('h3', {}, 'The places and people'),
      list('The places are simpler and smaller than the real ones, and distances are shorter.',
        'The people you meet are invented.'),
      h('h3', {}, 'Your progress'),
      h('p', {}, `It is kept ${KEPT}. There are no accounts, and ${IN_APP ? 'we never see your progress' : 'your progress is never sent anywhere'}.`),
      ...(IN_APP ? [
        h('h3', {}, 'Privacy'),
        h('p', {}, 'The app collects nothing about you. It works without the internet and sends us nothing.'),
        button('Privacy policy', () => showPolicy(host)),
        h('h3', {}, 'Questions or a mistake to report'),
        h('p', {}, 'Write to ', mailLink(), '.'),
      ] : [
        h('h3', {}, 'Counting visitors'),
        h('p', {}, 'We want to know how many people the game reaches, so each browser is counted once.'),
        list('On your first visit, your browser makes up a random number and sends it to the game’s own server. After that it only remembers that it was counted.',
          'The number says nothing about you. We do not ask for your name, use cookies or follow you to other sites.',
          'If your browser sends “Do Not Track” or “Global Privacy Control”, it is not counted.',
          'The game runs on Google Cloud. Like most web hosts, Google records every request, with the internet (IP) address, the time and the type of browser. Those records are normally deleted after 30 days. We do not use them to count or identify anyone.'),
      ]),
      h('h3', {}, 'Libraries and licences'),
      list('three 0.188.0, for the 3D view: MIT licence.', 'Scheherazade New by SIL Global, for the Arabic: SIL Open Font License 1.1.', ...(IN_APP ? ['Capacitor 9.2.1, to run on this device: MIT licence.'] : [])),
      h('p', {}, 'The Quran verses follow the text of the Tanzil Project, ', h('a', { href: QURAN_TEXT, target: '_blank', rel: 'noopener noreferrer' }, 'tanzil.net'), ': Creative Commons Attribution 3.0 licence.')),
    h('div', { class: 'modal-foot' }, button('Close', onClose, 'btn-main')))
}
