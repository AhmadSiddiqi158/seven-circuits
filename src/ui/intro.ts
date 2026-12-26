import { step } from '../content/index.ts'
import type { IntroProps, Screen } from './contract.ts'
import { button, h, mount, title } from './dom.ts'
import { disclosure, stepDetails } from './details.ts'
import { openDua } from './dua.ts'
import { icon, iconButton } from './icons.ts'
import { JOURNEY_NAME, lineFor, tidy } from './text.ts'
import { vignette } from './vignettes.ts'
import { HERE, IN_APP } from '../platform.ts'

/** Before each step. It also covers the 3D view while that loads. */
export function showIntro(host: HTMLElement, props: IntroProps): Screen {
  const info = step(props.stepId)
  const own = lineFor(info, props.pilgrim)
  const review = (id: string): void => void openDua(host, { dua: id }, 'Close')
  const buttons = !props.playable ? [button('Go on', props.onStart, 'btn-main')]
    : props.canWalk ? [
        button('Start', props.onStart, 'btn-main'), button('Do this step for me', props.onText),
      ]
    : [button('Do the steps without 3D', props.onText, 'btn-main')]

  return mount(host, h('main', { class: 'screen split intro' },
    h('div', { class: 'split-picture' }, vignette(props.stepId)),
    h('div', { class: 'split-top' }, iconButton('map', 'Map', props.onMap)),
    h('div', { class: 'split-panel' },
      h('div', { class: 'split-text' },
        h('p', { class: 'soft small' }, `${JOURNEY_NAME[props.journey]}, step ${props.index + 1} of ${props.count}`),
        title(info.title),
        h('p', { class: 'place' }, icon('goal'), h('span', {}, info.place)),
        h('p', { class: 'lead' }, info.child),
        h('p', {}, tidy(info.do)),
        // H0 is only an explanation, so the reason behind it is part of the main text.
        !props.playable && info.way && h('p', {}, tidy(info.way)),
        own && h('p', { class: 'own-line' }, h('strong', {}, `${own.label}: `), own.text),
        !props.canWalk && props.playable && h('p', { class: 'notice' }, `This ${HERE} cannot show the 3D view. ${IN_APP ? 'Go on without it.' : 'Try updating it, or go on without it.'}`),
        props.canWalk && props.playable && h('p', { class: 'small soft' }, '“Do this step for me” needs no walking. Press once for each part, at your own pace.'),
        disclosure('More detail', ...stepDetails(info, review))),
      h('div', { class: 'split-foot' }, ...buttons))))
}

