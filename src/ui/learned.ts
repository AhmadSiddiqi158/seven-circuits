import { noSetDua, step } from '../content/index.ts'
import { JOURNEYS } from '../journey/plans.ts'
import type { LearnedProps, Screen } from './contract.ts'
import { createBand } from './band.ts'
import { button, h, mount, title } from './dom.ts'
import { duaButtons } from './details.ts'
import { openDua } from './dua.ts'
import { foundLine } from './extras-words.ts'
import { icon, iconButton } from './icons.ts'
import { DETAIL_ONLY, JOURNEY_NAME, destination, sentences, tidy } from './text.ts'
import { vignette } from './vignettes.ts'

const tucked = new Set<string>()                                    // not again when the player comes back from the book
/** The picture slides into a small book. Without motion only the book shows. */
function intoTheBook(stepId: string): HTMLElement {
  const copy = !tucked.has(stepId) && h('div', { class: 'copy' }, vignette(stepId))
  tucked.add(stepId)
  return h('div', { class: 'tuck', 'aria-hidden': 'true' }, copy, icon('book'))
}

export function showLearned(host: HTMLElement, props: LearnedProps): Screen {
  const info = step(props.stepId)
  const order = JOURNEYS[props.journey]
  const place = order.indexOf(props.stepId) + 1
  const duas = info.duas.filter((id) => !DETAIL_ONLY.includes(id))
  const umrahEnds = props.journey === 'hajj' && props.stepId === 'U7'
  const news = foundLine(props.found)
  return mount(host, h('main', { class: 'screen split learned' },
    h('div', { class: 'split-picture' }, vignette(props.stepId), intoTheBook(props.stepId)),
    h('div', { class: 'split-top' }, iconButton('map', 'Map', props.onMap)),
    h('div', { class: 'split-panel' },
      h('div', { class: 'split-text' },
        createBand(place, order.length).el,
        h('p', { class: 'soft small' }, `${JOURNEY_NAME[props.journey]}, step ${place} of ${order.length}`),
        title(`You have learned: ${info.title}`),
        umrahEnds && h('p', { class: 'notice' }, 'Umrah is done. You leave ihram until the 8th.'),
        h('h2', {}, 'What to remember'),
        h('ul', { class: 'remember' }, ...sentences(tidy(info.do)).map((line) => h('li', {}, icon('tick'), h('span', {}, line)))),
        duas.length > 0 && h('h2', {}, 'Read the words again'),
        duas.length > 0 && duaButtons(duas, (id) => void openDua(host, { dua: id }, 'Close')),
        props.onPractise && button('Practise the words', props.onPractise),
        duas.length === 0 && info.none && h('p', { class: 'soft' }, `No set words here. ${tidy(noSetDua(info.none).says)}`),
        news && h('p', { class: 'notice' }, news),
        h('div', { class: 'stack' }, h('button', { class: 'btn-text', click: props.onBook }, 'Open your travel book'))),
      h('div', { class: 'split-foot' },
        button([props.next ? `Go on to ${destination(props.next)}` : 'Finish the journey', icon('next')], props.onNext, 'btn-main'),
        button('Do this step again', props.onAgain)))))
}
