// The travel book: one page for each step. A keepsake, so it never counts what is missing.
import { step } from '../content/index.ts'
import { practiceFor } from '../extras/practice.ts'
import type { BookProps, Screen } from './contract.ts'
import { button, h, mount, title } from './dom.ts'
import { duaButtons } from './details.ts'
import { openDua } from './dua.ts'
import { isFilled, newestPage, pageOf } from './extras-words.ts'
import { icon, iconButton } from './icons.ts'
import { createLive } from './live.ts'
import { showSight } from './meeting.ts'
import { DETAIL_ONLY } from './text.ts'
import { vignette } from './vignettes.ts'

const OPEN_BOOK = '(min-width: 60rem) and (min-height: 30.01rem)'   // two pages side by side; also in css/extras.css

export function showBook(host: HTMLElement, props: BookProps): Screen {
  const { save, steps } = props
  const top = (...more: HTMLElement[]): HTMLElement => h('div', { class: 'bar' }, iconButton('back', 'Back', props.onClose), ...more)
  if (!steps.some((id) => isFilled(save, id))) {
    return mount(host, h('main', { class: 'screen book' }, top(),
      h('div', { class: 'book-body empty' }, title('Your travel book'), h('p', {}, 'Your travel book is empty. A page fills each time you learn a step.'),
        button('Start the first step', props.onStart, 'btn-main'))))
  }

  const page = (id: string): HTMLElement => {
    const info = step(id)
    if (!isFilled(save, id)) return h('li', { class: 'page unfilled' }, h('h2', { tabindex: -1 }, info.title), h('p', { class: 'soft' }, 'This page fills when you have learned the step.'))
    const { found, met } = pageOf(save, id)
    const duas = info.duas.filter((d) => !DETAIL_ONLY.includes(d))
    return h('li', { class: 'page' },
      h('div', { class: 'page-picture' }, vignette(id)),
      h('h2', { tabindex: -1 }, info.title, h('span', { class: 'visually-hidden' }, ', page filled.')),
      h('p', {}, info.child),
      duas.length > 0 && h('h3', {}, 'Words'),
      duas.length > 0 && duaButtons(duas, (d) => void openDua(host, { dua: d }, 'Close')),
      practiceFor([id]).length > 0 && button('Practise the words', () => props.onPractise(id)),
      found.length > 0 && h('h3', {}, 'Found'),
      found.length > 0 && h('ul', { class: 'dua-list' }, ...found.map((sight) => h('li', {}, button([icon('eye'), h('span', {}, sight.title)], () => void showSight(host, sight), 'btn-row')))),
      met.length > 0 && h('h3', {}, 'Met'),
      ...met.map((line) => h('p', {}, line)))
  }
  const pages = steps.map(page)
  const live = createLive()
  const previous = button([icon('back'), 'Previous'], () => turn(-1), 'btn-small')
  const next = button(['Next', icon('next')], () => turn(1), 'btn-small')
  const wide = matchMedia(OPEN_BOOK)
  const at = Math.max(0, steps.indexOf(props.stepId ?? newestPage(save, steps) ?? ''))
  let spread = Math.floor(at / 2)
  const spreads = Math.ceil(steps.length / 2)

  const arrange = (): void => {
    pages.forEach((el, i) => { el.hidden = wide.matches && Math.floor(i / 2) !== spread })
    previous.disabled = spread === 0
    next.disabled = spread === spreads - 1
  }
  function turn(by: 1 | -1): void {
    const to = spread + by
    if (!wide.matches || to < 0 || to >= spreads) return
    spread = to
    const focused = document.activeElement
    arrange()
    if (focused === next && next.disabled) previous.focus()
    else if (focused === previous && previous.disabled) next.focus()
    live.announce(steps.slice(spread * 2, spread * 2 + 2).map((id) => step(id).title).join(' and '))
  }
  const pressed = (e: KeyboardEvent): void => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
    turn(e.key === 'ArrowRight' ? 1 : -1)
  }

  const screen = mount(host, h('main', { class: 'screen book' }, top(h('div', { class: 'book-turn' }, previous, next)),
    h('div', { class: 'book-body' }, title('Your travel book'), h('ol', { class: 'pages' }, ...pages)), live.el))
  arrange()
  wide.addEventListener('change', arrange)
  document.addEventListener('keydown', pressed)
  // The first page is right under the title, so the title keeps the focus there.
  const head = at === 0 ? null : pages[at]?.querySelector('h2')
  head?.focus({ preventScroll: true })
  if (!wide.matches && at > 0) pages[at]?.scrollIntoView()
  return {
    dispose() {
      wide.removeEventListener('change', arrange)
      document.removeEventListener('keydown', pressed)
      screen.dispose()
    },
  }
}
