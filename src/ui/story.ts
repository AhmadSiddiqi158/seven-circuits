// The film told in words on one page. It is made from the same list of shots, so it cannot differ from the film.
import { content } from '../content/index.ts'
import type { Screen, StoryProps } from './contract.ts'
import { button, h, mount, title, type Child } from './dom.ts'
import { duaWords, quranLine } from './dua.ts'
import { storyOf, tryLabel, type StoryPart } from './film-words.ts'
import { icon, iconButton } from './icons.ts'
import { ASK_SCHOLAR, JOURNEY_NAME, NOT_REVIEWED } from './text.ts'

/** Every dua in full, also the one that the film shows in part. */
function wholeDua(id: string): Child {
  const dua = content.duas[id]
  if (!dua || dua.status === 'checking') return null
  return h('section', { class: 'story-dua' }, h('h3', {}, dua.title), quranLine(id), ...duaWords(dua))
}
const write = (part: StoryPart): Child =>
  'dua' in part ? wholeDua(part.dua) : 'count' in part ? h('p', { class: 'story-count' }, part.count) : h('p', {}, part.say)

export function showStory(host: HTMLElement, props: StoryProps): Screen {
  const { onWatch } = props
  const heads = new Map<string, HTMLElement>()
  const sections = storyOf(props.timeline).map(({ stepId, title: name, parts }) => {
    const head = h('h2', { tabindex: -1 }, name)
    heads.set(stepId, head)
    return h('section', { class: 'story-step' }, head, ...parts.map(write),
      h('div', { class: 'story-actions' }, button(tryLabel(stepId), () => props.onTry(stepId)),
        onWatch && h('button', { class: 'btn-text', 'aria-label': `Watch from here: ${name}`, click: () => onWatch(stepId) }, 'Watch from here')))
  })
  const page = mount(host, h('main', { class: 'screen story' },
    h('div', { class: 'bar' }, iconButton('back', 'Back', props.onClose)),
    h('div', { class: 'story-body' },
      title(`${JOURNEY_NAME[props.journey]} in words`),
      props.notice && h('p', { class: 'notice', role: 'status' }, props.notice),
      onWatch && button([icon('play'), 'Watch the film'], () => onWatch(props.timeline.steps[0]!.stepId)),
      ...sections,
      h('p', { class: 'small soft' }, `${NOT_REVIEWED} ${ASK_SCHOLAR}`))))
  // Opened at a step, unless that is the first: then the top of the page, with its title and notice, is the right place.
  const head = props.stepId === props.timeline.steps[0]!.stepId ? undefined : heads.get(props.stepId ?? '')
  head?.focus({ preventScroll: true })
  head?.scrollIntoView()
  return page
}
