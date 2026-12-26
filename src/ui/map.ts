import { noSetDua, step } from '../content/index.ts'
import type { MapProps, Screen } from './contract.ts'
import { countedBand } from './band.ts'
import { button, h, mount, s, title } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { disclosure, duaButtons, stepDetails } from './details.ts'
import { openDua } from './dua.ts'
import { icon, iconButton } from './icons.ts'
import { DETAIL_ONLY, JOURNEY_NAME, tidy } from './text.ts'

type State = 'done' | 'here' | 'later'
const WORD: Record<State, string> = { done: 'Done', here: 'You are here', later: 'Later' }

export function showMap(host: HTMLElement, props: MapProps): Screen {
  const saved = props.save.journeys[props.journey]
  const state = (id: string): State => (id === props.current ? 'here' : saved.done.includes(id) ? 'done' : 'later')
  const done = props.order.filter((id) => saved.done.includes(id)).length

  const stop = (id: string): HTMLElement => {
    const info = step(id)
    const now = state(id)
    // The Hajj film only tells of the Umrah, so its separate steps are watched from the Umrah road.
    const watch = props.journey === 'hajj' && id.startsWith('U') ? null : (): void => props.onWatch(id)
    const open = (): void => (now === 'later' ? readAhead(host, id, watch) : props.onPlay(id))
    return h('li', { class: `stop ${now}` },
      h('span', { class: 'stop-mark', 'aria-hidden': 'true' }, now === 'done' && icon('tick')),
      h('button', { class: 'stop-button', click: open, 'aria-current': now === 'here' ? 'step' : null },
        h('span', { class: 'stop-title' }, info.title), h('span', { class: 'stop-place' }, info.place),
        h('span', { class: 'stop-state' }, h('strong', {}, WORD[now]), now === 'done' ? ', play again' : now === 'later' ? ', read ahead' : ', go on')),
      now !== 'later' && watch && h('button', { class: 'stop-watch', 'aria-label': `Watch this step: ${info.title}`, click: watch }, icon('play'), h('span', {}, 'Watch')))
  }
  const list = (ids: readonly string[]): HTMLElement => h('ol', { class: 'stops' }, ...ids.map(stop))

  // In Hajj, the Umrah part folds away once it is done.
  const first = props.order.filter((id) => props.journey === 'hajj' && (id === 'H0' || id.startsWith('U')))
  const rest = props.order.filter((id) => !first.includes(id))
  const firstDone = first.length > 0 && first.every((id) => state(id) === 'done')
  const fold = h('details', { class: 'fold', open: !firstDone },
    h('summary', {}, h('span', {}, 'Umrah first'), h('span', { class: 'soft' }, firstDone ? 'Done' : ''), icon('down')), list(first))

  return mount(host, h('main', { class: 'screen map' },
    h('div', { class: 'bar' }, iconButton('home', 'Home', props.onHome), h('div', { class: 'bar-end' }, iconButton('book', 'Travel book', props.onBook), iconButton('settings', 'Settings', props.onSettings))),
    h('div', { class: 'map-body' },
      h('div', { class: 'map-list' },
        title(`Your road through ${JOURNEY_NAME[props.journey]}`),
        countedBand(done, props.order.length, 'steps'),
        first.length > 0 && fold,
        first.length > 0 && h('h2', { class: 'stops-heading' }, 'Hajj, from the 8th'),
        list(rest)),
      h('figure', { class: 'map-picture' }, places(props), h('figcaption', { class: 'soft small' }, 'Not to scale')))))
}

/** A later step can be read, not played. */
function readAhead(host: HTMLElement, id: string, watch: (() => void) | null): void {
  const info = step(id)
  const heading = dialogTitle(info.title)
  const duas = info.duas.filter((d) => !DETAIL_ONLY.includes(d))
  const review = (d: string): void => void openDua(host, { dua: d }, 'Close')
  const close = (): void => modal.dispose()
  const modal = openModal(host, { className: 'sheet', title: heading, onEscape: close },
    h('div', { class: 'modal-scroll', tabindex: 0, role: 'group', 'aria-label': info.title },
      heading,
      h('p', { class: 'soft' }, 'This step comes later. Read about it now, and play it when you get there.'),
      h('p', { class: 'lead' }, info.child), h('p', {}, tidy(info.do)),
      duas.length > 0 && duaButtons(duas, review),
      info.none && h('p', { class: 'soft' }, `No set words here: ${info.none}. ${tidy(noSetDua(info.none).says)}`),
      disclosure('More detail', ...stepDetails(info, review))),
    h('div', { class: 'modal-foot' }, button('Close', close, 'btn-main'), watch && button([icon('play'), 'Watch this step'], () => { close(); watch() })))
}

// --- The side picture, on wide screens ---------------------------------------------------------

type Stop = { name: string; x: number; y: number; steps: string[]; draw: () => SVGElement[] }
const d = (path: string, fill: string): SVGElement => s('path', { d: path, fill })
const kaaba = (): SVGElement[] => [
  d('M-58 14V-22H58V14zM-64 14V-54h8V14zM56 14V-54h8V14z', '#C3CAD3'), d('M-22 18V-26L4 -30V20z', '#1C1C22'), d('M4 20V-30L22 -26V17z', '#2A2A33'), d('M-22 -14L4 -18V-13L-22 -9z', '#C9A227'), d('M4 -18L22 -14V-9L4 -13z', '#A98619')]
const tent = (x: number, y: number): SVGElement[] => [d(`M${x - 18} ${y - 12}L${x} ${y - 30}V${y}H${x - 14}V${y - 12}z`, '#F7F9FA'), d(`M${x + 18} ${y - 12}L${x} ${y - 30}V${y}H${x + 14}V${y - 12}z`, '#CBD5DE')]
const HAJJ_PLACES: Stop[] = [
  { name: 'Makkah', x: 150, y: 120, steps: ['H0', 'U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'H7', 'H9'], draw: kaaba },
  { name: 'Mina', x: 330, y: 250, steps: ['H1', 'H4', 'H5', 'H6', 'H8'], draw: () => [...tent(-30, 4), ...tent(28, 0), ...tent(0, 22)] },
  { name: 'Muzdalifah', x: 170, y: 400, steps: ['H3'], draw: () => [d('M-58 20L-24 -16L20 4L58 20z', '#8A7563'), d('M-24 -16L20 4L6 20z', '#75614F'), d('M-4 16V-34H4V16z', '#7F90B8'), d('M-10 -44H10V-32H-10z', '#F0B429')] },
  { name: 'Arafat', x: 350, y: 530, steps: ['H2'], draw: () => [d('M-56 20L-24 -14L0 -26L26 -10L56 20z', '#8A7563'), d('M0 -26L26 -10L56 20H8z', '#75614F'), d('M-4 -24V-54H4V-24z', '#FFFFFF')] },
]
const UMRAH_PLACES: Stop[] = [
  { name: 'The miqat', x: 330, y: 120, steps: ['U1'], draw: () => [d('M-44 18V-32h8V18zM36 18V-32h8V18zM-50 -44H50V-28H-50z', '#1E6B52')] },
  { name: 'The Sacred Mosque', x: 170, y: 320, steps: ['U2', 'U3', 'U4', 'U5'], draw: kaaba },
  { name: 'Safa and Marwah', x: 350, y: 520, steps: ['U6', 'U7'], draw: () => [d('M-66 18L-48 -12L-26 -18L-8 18zM8 18L28 -18L50 -10L66 18z', '#8A7563'), d('M-26 -18L-8 18H-34zM50 -10L66 18H40z', '#75614F')] },
]

function places({ journey, current }: MapProps): SVGElement {
  const stops = journey === 'hajj' ? HAJJ_PLACES : UMRAH_PLACES
  const route = stops.map((p, i) => {
    const last = stops[i - 1]
    if (!last) return `M${p.x} ${p.y + 34}`
    const mid = (last.y + p.y) / 2 + 17
    return `C${last.x} ${mid} ${p.x} ${mid} ${p.x} ${p.y + 34}`
  }).join('')
  const line = (width: number, stroke: string, dash = ''): SVGElement =>
    s('path', { d: route, fill: 'none', stroke, 'stroke-width': width, ...(dash ? { 'stroke-dasharray': dash } : {}) })
  return s('svg', { viewBox: '0 0 500 640', role: 'img', 'aria-label': `The places of ${JOURNEY_NAME[journey]}: ${stops.map((p) => p.name).join(', ')}. Not to scale.` },
    d('M0 0H500V640H0z', '#CBB899'), d('M0 0H500V60L380 96L250 40L120 90L0 50z', '#B79A7E'), d('M500 170V430L440 360L468 270z', '#BBA685'), d('M0 200L70 270L40 360L0 380z', '#BBA685'), d('M0 640V560L120 600L260 580L400 620L500 590V640z', '#B79A7E'),
    line(30, '#17213D'), line(24, '#A3173A'), line(10, '#F0B429', '10 12'), line(4, '#FFFFFF', '4 18'),
    ...stops.map((p) => {
      const here = current !== null && p.steps.includes(current)
      const width = p.name.length * 10.5 + 28
      return s('g', { transform: `translate(${p.x} ${p.y})` },
        s('ellipse', { cx: 0, cy: 20, rx: 84, ry: 26, fill: here ? '#F0B429' : '#DCE5EA' }), ...p.draw(),
        s('rect', { class: 'place-tag', x: -width / 2, y: 52, width, height: here ? 54 : 32, rx: 6 }),
        s('text', { class: 'place-name', x: 0, y: 74, 'text-anchor': 'middle' }, document.createTextNode(p.name)),
        ...(here ? [s('text', { class: 'place-here', x: 0, y: 96, 'text-anchor': 'middle' }, document.createTextNode('You are here'))] : []))
    }))
}
