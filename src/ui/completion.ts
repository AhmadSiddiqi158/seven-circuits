import { dua } from '../content/index.ts'
import { JOURNEYS, RETURN_DUA } from '../journey/plans.ts'
import type { CompletionProps, Screen } from './contract.ts'
import { createBand } from './band.ts'
import { button, h, mount, title } from './dom.ts'
import { arabicBlock, sayLine } from './dua.ts'
import { icon, iconButton } from './icons.ts'
import { openingScene } from './scene.ts'
import { JOURNEY_NAME, NOT_REVIEWED, isLong } from './text.ts'

export function showCompletion(host: HTMLElement, props: CompletionProps): Screen {
  const steps = JOURNEYS[props.journey].length
  const back = dua(RETURN_DUA)
  return mount(host, h('main', { class: 'screen split completion' },
    h('div', { class: 'split-picture' }, openingScene()),
    h('div', { class: 'split-top' }, iconButton('home', 'Home', props.onHome)),
    h('div', { class: 'split-panel' },
      h('div', { class: 'split-text' },
        createBand(steps, steps).el,
        title(`You have learned the steps of ${JOURNEY_NAME[props.journey]}`),
        h('p', {}, 'Only Allah knows whose worship is accepted. Before you travel, check your plans with a scholar.'),
        back.status !== 'checking' && h('section', { class: 'return-dua' },
          h('h2', {}, back.title), arabicBlock(back.arabic, isLong(back)), sayLine(back.say), h('p', { class: 'meaning' }, back.meaning),
          h('p', { class: 'small soft' }, back.source)),
        h('p', { class: 'small soft' }, NOT_REVIEWED)),
      h('div', { class: 'split-foot' },
        props.journey === 'umrah' && button(['Go on to Hajj', icon('next')], props.onHajj, 'btn-main'),
        button([icon('map'), 'See the map and replay a step'], props.onMap, props.journey === 'hajj' ? 'btn-main' : ''),
        h('div', { class: 'pair' }, button('Open your travel book', props.onBook, 'btn-small'), button('Watch the whole journey', props.onWatch, 'btn-small'))))))
}
