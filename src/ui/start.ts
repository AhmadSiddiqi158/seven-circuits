import { content } from '../content/index.ts'
import { JOURNEYS } from '../journey/plans.ts'
import type { JourneyId } from '../types.ts'
import type { Screen, StartProps } from './contract.ts'
import { ask } from './ask.ts'
import { createBand } from './band.ts'
import { h, mount, title } from './dom.ts'
import { icon, iconButton } from './icons.ts'
import { openingScene } from './scene.ts'
import { FILM_MINUTES, JOURNEY_NAME } from './text.ts'
import { HERE } from '../platform.ts'

const NOTICES = {
  blocked: `This ${HERE} is not saving your progress. You can still play to the end.`,
  unreadable: 'Your saved progress could not be read, so this is a fresh start.',
  newer: 'Your saved progress comes from a newer version of this game, so it cannot be used here. What you do now will not be saved.',
}

export function showStart(host: HTMLElement, props: StartProps): Screen {
  const card = (journey: JourneyId, about: string, choose: () => void): HTMLElement => {
    const order = JOURNEYS[journey]
    const done = order.filter((id) => props.save.journeys[journey].done.includes(id)).length
    return h('div', { class: 'journey' }, h('button', { class: 'journey-walk', click: choose },
      h('span', { class: 'journey-name' }, h('span', {}, JOURNEY_NAME[journey]), icon('next')),
      h('span', { class: 'journey-about' }, done > 0 ? `${done} of ${order.length} steps done` : about),
      createBand(done, order.length).el),
    h('button', { class: 'journey-watch', 'aria-label': `Watch ${JOURNEY_NAME[journey]}, about ${FILM_MINUTES} minutes`, click: () => props.onWatch(journey) },
      icon('play'), h('span', {}, 'Watch'), h('span', { class: 'journey-about' }, `${FILM_MINUTES} min`)))
  }
  const chooseHajj = async (): Promise<void> => {
    const begun = props.save.journeys.hajj.done.length > 0
    if (begun || !props.umrahDone) return props.onChoose('hajj', 'go on')
    const answer = await ask(host, {
      title: 'Your Umrah steps are done. Where shall Hajj begin?',
      choices: [
        { id: 'H1', label: 'Start from the 8th', detail: 'Enter ihram again and go to Mina.' },
        { id: 'U1', label: 'Do Umrah again first', detail: 'The whole tamattu’ Hajj, from its Umrah.' },
        { id: 'cancel', label: 'Go back' },
      ],
    })
    if (answer === 'H1' || answer === 'U1') props.onChoose('hajj', answer)
  }

  const { resume } = props
  return mount(host, h('main', { class: 'screen start' },
    openingScene(),
    h('header', { class: 'start-top' },
      h('div', { class: 'start-title' }, title('Seven Circuits'), h('p', {}, 'Learn Umrah and Hajj: walk it or watch it.')),
      iconButton('settings', 'Settings', props.onSettings)),
    h('div', { class: 'start-panel' },
      props.notice && h('p', { class: 'notice', role: 'status' }, NOTICES[props.notice]),
      resume && h('button', { class: 'btn btn-main btn-continue', click: props.onContinue },
        h('span', {}, `Continue: ${content.steps[resume.stepId]?.title ?? JOURNEY_NAME[resume.journey]}`), icon('next')),
      h('div', { class: 'journeys' },
        card('umrah', `${JOURNEYS.umrah.length} steps`, () => props.onChoose('umrah', 'go on')),
        card('hajj', `${JOURNEYS.hajj.length} steps, Umrah first`, () => void chooseHajj())),
      h('p', { class: 'start-links' }, h('button', { class: 'btn-text', click: props.onAbout }, 'About'),
        props.onBook && h('button', { class: 'btn-text', click: props.onBook }, 'Travel book')))))
}
