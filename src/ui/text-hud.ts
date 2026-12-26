// "Do this step for me": an ordinary page for the same step, with the same counts and duas and no 3D.
import { step as stepText } from '../content/index.ts'
import type { Hud, JourneyId, PilgrimId } from '../types.ts'
import { createBand } from './band.ts'
import { button, fill, h, title } from './dom.ts'
import { createStrip } from './dua.ts'
import { createHudCore } from './hud-core.ts'
import { icon, iconButton } from './icons.ts'
import { salmaFace } from './people.ts'
import { circuitText, unitsDone } from './text.ts'
import { vignette } from './vignettes.ts'

export function createTextHud(host: HTMLElement, step: { journey: JourneyId; stepId: string; pilgrim: PilgrimId; canWalk: boolean }): Hud {
  const info = stepText(step.stepId)
  const root = h('main', { class: 'screen split text-hud' })
  const core = createHudCore(host, root)
  const NEXT = 'Do the next part'

  const heading = title(info.title)
  const goal = h('p', { class: 'text-goal', hidden: true })
  const band = createBand()
  const count = h('p', { class: 'text-count' })
  const circuit = h('p', { class: 'soft', hidden: true })
  const progress = h('div', { class: 'text-progress', hidden: true }, band.el, count, circuit)
  const caption = h('div', { class: 'text-caption', hidden: true })
  const strip = h('div', {})
  const extras = h('div', { class: 'also-here', hidden: true })
  let extrasNow = ''
  const next = button(NEXT, () => core.emit('doForMe'), 'btn-main')
  const talbiyah = button('Say the talbiyah', () => core.emit('talbiyah'))
  talbiyah.hidden = true
  let countSaid = ''
  let goalSaid: string | null = null
  let lastSaid: string | null = null

  root.append(
    h('div', { class: 'split-picture' }, vignette(step.stepId)),
    h('div', { class: 'split-top' }, iconButton('map', 'Map', () => core.emit('map')), iconButton('menu', 'Menu', () => core.emit('menu'))),
    h('div', { class: 'split-panel' },
      h('div', { class: 'split-text' }, h('p', { class: 'soft small' }, 'Done for you, one part at a time'), heading, goal, progress, caption, strip, extras),
      h('div', { class: 'split-foot' }, next, talbiyah, step.canWalk && button('Walk it myself', () => core.emit('group')))))
  host.append(root)
  heading.focus({ preventScroll: true })

  const speak = (text: string, hint: boolean): void => {
    fill(caption, salmaFace(hint), h('p', {}, text))
    caption.classList.toggle('hint', hint)
    caption.hidden = false
    core.announce(`Salma: ${text}`)
    lastSaid = text
  }

  return {
    // Distances and directions mean nothing without the walk.
    setGoal(text) {
      goal.hidden = text === null
      goal.textContent = text
      if (text !== null && text !== goalSaid) core.announce(text)
      goalSaid = text
    },
    setGoalArrow() {},
    setProgress(label, done, total) {
      progress.hidden = total === 0
      band.set(done, total)
      const text = unitsDone(label, done, total)
      if (total === 0 || text === countSaid) return
      countSaid = text
      count.textContent = text
      core.announce(text)
    },
    setDial(dial) {
      circuit.hidden = dial === null
      if (dial) circuit.textContent = circuitText(dial.done, dial.total)
    },
    setAction(label) { next.textContent = label ?? NEXT },
    setGroup() {},
    setTalbiyah(on) { talbiyah.hidden = !on },
    showDua(ref, mode) {
      if (mode === 'full') return core.showFull(ref)
      strip.append(createStrip(ref, () => void core.showFull(ref)))   // one press can pass several duas
      return Promise.resolve()
    },
    hideStrip() { strip.replaceChildren() },
    hint(text) { speak(text, true) },
    say(text) { speak(text, false) },
    announce: core.announce,
    setExtras(list, open) {
      const key = JSON.stringify(list)
      if (key === extrasNow) return                                 // the list comes again on every refresh
      extrasNow = key
      const focused = extras.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.id : undefined
      const buttons = list.map(({ id, label }) => {
        const one = button([icon(id.startsWith('P') ? 'people' : 'eye'), h('span', {}, label)], () => open(id), 'btn-row')
        one.dataset.id = id
        return one
      })
      extras.hidden = list.length === 0
      fill(extras, h('h2', {}, 'Also here'), h('ul', { class: 'dua-list' }, ...buttons.map((one) => h('li', {}, one))))
      if (focused) (buttons.find((one) => one.dataset.id === focused) ?? next).focus({ preventScroll: true })
    },
    on: core.on,
    said: () => lastSaid,
    setVisible(on) { root.hidden = !on },
    dispose: core.dispose,
  }
}
