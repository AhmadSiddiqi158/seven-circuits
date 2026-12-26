// Controls and captions over the 3D view. The space between them lets touches through to the canvas.
import { content, step as stepText } from '../content/index.ts'
import type { DuaRef, Hud, JourneyId, PilgrimId } from '../types.ts'
import { createBand } from './band.ts'
import { createDial } from './dial.ts'
import { returnFocus } from './dialog.ts'
import { button, fill, h } from './dom.ts'
import { createStrip } from './dua.ts'
import { createHudCore } from './hud-core.ts'
import { icon } from './icons.ts'
import { salmaFace } from './people.ts'
import { circuitText, goalParts, goalText, isShort, paginate, readingTime, unitCount, unitsDone } from './text.ts'

export function createHud(host: HTMLElement, step: { journey: JourneyId; stepId: string; pilgrim: PilgrimId }): Hud {
  const root = h('div', { class: 'hud', role: 'region', 'aria-label': `${stepText(step.stepId).title}, controls` })
  const core = createHudCore(host, root)
  const say = core.announce

  const band = createBand()
  const count = h('p', {})
  const progress = h('div', { class: 'hud-progress', hidden: true }, band.el, count)

  const arrow = h('span', { class: 'goal-arrow' }, icon('arrow'))
  const pin = h('span', { class: 'goal-pin' }, icon('goal'))
  // One sentence in pieces, because the card on phones puts the count and the distance on the right.
  const lead = h('span', { class: 'goal-lead' })
  const remark = h('span', { class: 'goal-remark' })
  const away = h('span', { class: 'goal-away' })
  const join = (text: string): HTMLElement => h('span', { class: 'goal-join' }, text)
  const beforeRemark = join(': '), beforeAway = join(', ')
  const goalWords = h('span', { class: 'goal-words' }, lead, beforeRemark, remark, beforeAway, away)
  const goal = h('p', { class: 'hud-goal', hidden: true }, arrow, pin, goalWords)
  arrow.hidden = true
  const dial = createDial()
  const where = h('div', { class: 'hud-where' }, dial.el, goal)
  const card = h('div', { class: 'hud-card is-empty' }, where, progress)
  const readWords = (): HTMLElement => h('span', { class: 'chip-lead' }, 'Read the words: ')
  const talbiyah = button([icon('say'), readWords(), h('span', { class: 'chip-name' }, 'Talbiyah')], () => core.emit('talbiyah'), 'btn-small hud-talbiyah')
  talbiyah.hidden = true
  const strip = h('div', { class: 'hud-strip' })

  const words = h('span', { class: 'caption-words' })
  const dots = h('span', { class: 'caption-pages', 'aria-hidden': 'true' })
  const face = h('span', {})
  const caption = h('button', { class: 'hud-caption', hidden: true, click: () => turnPage() }, face, words, dots)
  const actionWords = h('span', {})
  const action = h('button', { class: 'btn btn-main hud-action', hidden: true, click: () => core.emit('act') }, actionWords, h('kbd', { 'aria-hidden': 'true' }, 'Space'))
  const two = (short: string, long: string): HTMLElement[] => [h('span', { class: 'if-narrow' }, short), h('span', { class: 'if-wide' }, long)]
  const group = button(two('With the group', 'Walk with the group'), () => core.emit('group'), 'btn-small')
  group.setAttribute('aria-pressed', 'false')

  const doForMe = button(two('Do this for me', 'Do this step for me'), () => core.emit('doForMe'), 'btn-small hud-do')

  const barButton = (name: 'map' | 'menu', label: string): HTMLElement =>
    h('button', { class: `btn btn-small hud-${name}`, 'aria-label': label, click: () => core.emit(name) }, icon(name), h('span', { class: 'if-wide' }, label))

  root.append(
    h('div', { class: 'hud-top' }, barButton('map', 'Map'), card, barButton('menu', 'Menu'), h('div', { class: 'hud-chips' }, talbiyah, strip), caption),
    h('div', { class: 'hud-bottom' }, action, h('div', { class: 'hud-help' }, group, doForMe)))
  host.append(root)

  let round: { done: number; total: number; turn: number } | null = null
  let goalShown = ''
  /** On the way to the start line there is no circuit yet. Later the goal often starts with "Circuit 3", so the dial does not repeat it. */
  const arrange = (): void => {
    const text = goal.hidden ? '' : goalShown
    const waiting = round !== null && round.done === 0 && round.turn === 0 && text.startsWith('Go to')
    dial.el.hidden = round === null || waiting
    where.classList.toggle('with-dial', !dial.el.hidden)
    where.classList.toggle('named', round !== null && text.startsWith(circuitText(round.done, round.total)))
    card.classList.toggle('no-goal', Boolean(goal.hidden))
    card.classList.toggle('has-remark', !remark.hidden)
    card.classList.toggle('has-count', !progress.hidden)
    card.classList.toggle('is-empty', [goal, progress, dial.el].every((el) => el.hidden))
  }
  const writeGoal = (text: string, metres: number | undefined): void => {
    const parts = goalParts(text, metres)
    lead.textContent = parts.lead
    remark.textContent = parts.remark
    away.textContent = parts.away
    remark.hidden = beforeRemark.hidden = parts.remark === ''
    away.hidden = beforeAway.hidden = parts.away === ''
    goalShown = text
  }
  let goalSaid: string | null = null
  let countSaid = ''
  let timer = 0
  let pages: string[] = []
  let lastSaid: string | null = null
  let offered = false
  /** On phones "Do this for me" comes with a hint, and stays until the goal or the count changes. Elsewhere it is always there. */
  const offerHelp = (on: boolean): void => {
    const hadFocus = document.activeElement === doForMe
    root.classList.toggle('is-stuck', on)
    if (hadFocus && doForMe.getClientRects().length === 0) returnFocus(null)
  }
  const hideCaption = (): void => {
    clearTimeout(timer)
    const hadFocus = document.activeElement === caption
    caption.hidden = true
    root.classList.remove('is-speaking')
    if (hadFocus) returnFocus(null)
  }
  const showPage = (count: number): void => {
    const [page = ''] = pages
    fill(words, page)
    Array.from(dots.children).forEach((dot, i) => dot.classList.toggle('on', i === count - pages.length))
    clearTimeout(timer)
    timer = window.setTimeout(turnPage, readingTime(page, count))
  }
  /** On to the rest of a long caption, by itself or with a tap. After the last page it goes away. */
  function turnPage(): void {
    pages.shift()
    if (pages.length === 0) hideCaption()
    else showPage(dots.childElementCount)
  }
  const speak = (text: string, hint: boolean): void => {
    fill(face, salmaFace(hint))
    caption.classList.toggle('hint', hint)
    caption.hidden = false
    root.classList.add('is-speaking')                               // the chips make room before the lines are measured
    // Three lines at most, measured in the real box, with room kept for the page dots.
    dots.replaceChildren(h('i', {}))
    const limit = parseFloat(getComputedStyle(words).lineHeight) * 3 + 2
    pages = paginate(text, (page) => { fill(words, page); return words.offsetHeight <= limit })
    const count = pages.length
    dots.replaceChildren(...(count > 1 ? pages.map(() => h('i', {})) : []))
    showPage(count)
    say(`Salma: ${text}`)
    lastSaid = text
    if (!hint) return
    offerHelp(true)
    if (!offered) say('You can also have this step done for you.')
    offered = true
  }
  const showStrip = (ref: DuaRef): void => {
    const chip = createStrip(ref, () => void core.showFull(ref))
    const dua = 'dua' in ref ? content.duas[ref.dua] : undefined
    chip.classList.toggle('short', dua !== undefined && isShort(dua))
    chip.prepend(readWords())
    strip.replaceChildren(chip)
  }

  return {
    setGoal(text, metres) {
      goal.hidden = text === null
      if (text !== null) writeGoal(text, metres)
      arrange()
      // The distance changes all the time, so only a new goal is announced.
      if (text !== null && text !== goalSaid) say(goalText(text, metres))
      if (text !== goalSaid) offerHelp(false)
      goalSaid = text
    },
    setGoalArrow(radians) {
      arrow.hidden = radians === null
      pin.hidden = radians !== null
      if (radians !== null) arrow.style.setProperty('rotate', `${radians.toFixed(2)}rad`)
    },
    setProgress(label, done, total) {
      progress.hidden = total === 0
      arrange()
      band.set(done, total)
      const text = unitCount(label, done, total)
      if (total === 0 || text === countSaid) return
      countSaid = text
      fill(count, text, !text.endsWith('done') && h('span', { class: 'if-wide' }, ' done'))
      if (caption.classList.contains('hint')) hideCaption()
      offerHelp(false)
      say(unitsDone(label, done, total))
    },
    setDial(state) {
      dial.set(state)
      round = state
      arrange()
    },
    setAction(label) {
      const hadFocus = document.activeElement === action
      action.hidden = label === null
      if (label === null) { if (hadFocus) returnFocus(null); return }
      if (actionWords.textContent !== label || !action.dataset.said) say(`${label}: ready`)
      actionWords.textContent = label
      action.dataset.said = 'yes'
    },
    setGroup(on) { group.setAttribute('aria-pressed', String(on)) },
    setTalbiyah(on) {
      const hadFocus = document.activeElement === talbiyah
      talbiyah.hidden = !on
      if (hadFocus && !on) returnFocus(null)
    },
    showDua(ref, mode) {
      if (mode === 'full') { strip.replaceChildren(); return core.showFull(ref) }
      showStrip(ref)
      return Promise.resolve()
    },
    hideStrip() {
      const hadFocus = strip.contains(document.activeElement)
      strip.replaceChildren()
      if (hadFocus) returnFocus(null)
    },
    hint(text) { speak(text, true) },
    say(text) { speak(text, false) },
    announce: core.announce,
    setExtras() {},                                                 // the action button opens them here
    on: core.on,
    said: () => lastSaid,
    setVisible(on) { root.hidden = !on },
    dispose() { clearTimeout(timer); core.dispose() },
  }
}
