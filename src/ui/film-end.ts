// After a film. Nothing was learned by doing, so there is no woven band here and nothing is called complete.
import { dua, step } from '../content/index.ts'
import { RETURN_DUA } from '../journey/plans.ts'
import type { FilmEndProps, Screen } from './contract.ts'
import { button, h, mount, title } from './dom.ts'
import { duaWords } from './dua.ts'
import { LEFT_OUT } from './film-words.ts'
import { icon, iconButton } from './icons.ts'
import { openingScene } from './scene.ts'
import { ASK_SCHOLAR, JOURNEY_NAME, NOT_REVIEWED } from './text.ts'

export function showFilmEnd(host: HTMLElement, props: FilmEndProps): Screen {
  const { journey, resume } = props
  const back = dua(RETURN_DUA)
  const other = JOURNEY_NAME[journey === 'umrah' ? 'hajj' : 'umrah']
  return mount(host, h('main', { class: 'screen split film-end' },
    h('div', { class: 'split-picture' }, openingScene()),
    h('div', { class: 'split-top' }, iconButton('home', 'Home', props.onClose)),
    h('div', { class: 'split-panel' },
      h('div', { class: 'split-text' },
        title(`That was ${JOURNEY_NAME[journey]}`),
        h('p', {}, `${journey === 'umrah' ? 'You have seen every step.' : 'You have seen each day of Hajj.'} Walking it yourself helps the words stay.`),
        back.status !== 'checking' && h('section', { class: 'return-dua' },
          h('h2', {}, 'On the way home'), ...duaWords(back), h('p', { class: 'small soft' }, back.source)),
        h('h2', {}, 'Not shown in the film'),
        h('ul', { class: 'dua-list' }, ...LEFT_OUT[journey].map(([text, stepId]) => h('li', {}, button([h('span', {}, text), icon('next')], () => props.onStep(stepId), 'btn-row')))),
        h('p', {}, 'You will find these in the steps, under “More detail”.'),
        h('p', { class: 'small soft' }, `${NOT_REVIEWED} ${ASK_SCHOLAR}`)),
      h('div', { class: 'split-foot' },
        button(resume ? `Continue: ${step(resume).title}` : 'Walk it yourself', props.onWalk, 'btn-main'),
        h('div', { class: 'pair' }, button(`Watch the ${other} film`, props.onOther), button('Watch again', props.onAgain))))))
}
