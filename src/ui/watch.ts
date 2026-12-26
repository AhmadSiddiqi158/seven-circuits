// The film player: words and controls over the 3D picture. src/film/watch.ts moves the film and calls this screen.
import { filmDua, step as stepText } from '../content/index.ts'
import type { Cut } from '../film/film.ts'
import type { WatchProps, WatchScreen } from './contract.ts'
import { createBand } from './band.ts'
import { fill, h, title } from './dom.ts'
import { duaWords, quranLine } from './dua.ts'
import { clock, spoken, tryLabel } from './film-words.ts'
import { icon, iconButton } from './icons.ts'
import { createLive } from './live.ts'
import { JOURNEY_NAME, shortTitle, unitCount } from './text.ts'
import { vignette } from './vignettes.ts'
import { SPEED_NAMES, showWatchOptions } from './watch-options.ts'

type Now = Parameters<WatchScreen['time']>[0]
const SPEED_ORDER = ['slower', 'normal', 'faster'] as const
const SHOW_ALL = 4000                                               // milliseconds that every control shows when a film opens

// Whether the last thing used was a keyboard. Someone who uses one must see where they are.
let byKey = false
addEventListener('keydown', () => { byKey = true }, true)
addEventListener('pointerdown', () => { byKey = false }, true)

export function showWatch(host: HTMLElement, props: WatchProps): WatchScreen {
  const { timeline } = props
  const { steps } = timeline
  const live = createLive()
  let film = props.film
  let pilgrim = props.pilgrim
  let arabicSize = props.arabicSize
  let now: Now | null = null
  let words: Cut['words'] | null = null
  let stepId = steps[0]!.stepId
  let options: { dispose(): void } | null = null

  // The card over the picture
  const name = h('span', { class: 'watch-name' })
  const short = h('span', { class: 'watch-short' })
  const band = createBand()
  const count = h('p', { class: 'watch-count' })
  const card = h('div', { class: 'watch-card' }, h('p', { class: 'watch-title' }, name, short), band.el, count)

  // The picture, and what covers it
  const scene = h('div', { class: 'watch-scene', click: props.onToggle })
  const cover = h('div', { class: 'watch-cover' })
  let opened = false

  // The words
  const caption = h('p', { class: 'watch-caption' })
  const late = h('p', { class: 'watch-caption watch-late', hidden: true }, 'Getting the place ready…')
  const dua = h('div', { class: 'watch-dua', hidden: true })
  const panel = h('div', { class: 'watch-words' }, late, caption, dua)

  // The controls
  const playIcon = h('span', {}), playWord = h('span', {})
  const play = h('button', { class: 'btn watch-play', click: props.onToggle }, playIcon, playWord)
  const skip = (kind: 'previous' | 'following', label: string, click: () => void): HTMLElement =>
    h('button', { class: `btn watch-${kind}`, 'aria-label': label, click }, icon(kind))
  const parts = steps.map((s, i) => {
    const fillBar = h('span', { class: 'part-done' })
    const el = h('button', { class: 'watch-part', 'aria-label': `Step ${i + 1} of ${steps.length}, ${stepText(s.stepId).title}`, click: () => props.onSeek(s.start) },
      h('span', { class: 'part-bar' }, fillBar))
    el.style.setProperty('flex-grow', String(Math.round(s.end - s.start)))
    return { el, fillBar }
  })
  const time = h('p', { class: 'watch-time' })
  const attempt = h('button', { class: 'btn btn-small watch-try', click: () => props.onTry(stepId) })

  const root = h('main', { class: 'screen watch' },
    h('button', { class: 'btn btn-small watch-skip', click: () => props.onText(stepId) }, 'Read this film as text'),
    h('div', { class: 'visually-hidden' }, title(`The ${JOURNEY_NAME[props.journey]} film`)),
    scene, cover,
    h('div', { class: 'watch-top' }, iconButton('back', 'Back', props.onClose), card, iconButton('settings', 'Options', openOptions)),
    panel,
    h('div', { class: 'watch-controls' },
      h('div', { class: 'watch-buttons' }, skip('previous', 'Previous step', props.onBack), play, skip('following', 'Next step', props.onNext), time),
      h('div', { class: 'watch-parts', role: 'group', 'aria-label': 'Steps' }, ...parts.map((p) => p.el)),
      attempt),
    live.el)

  function writeStep(id: string): void {
    stepId = id
    name.textContent = stepText(id).title
    short.textContent = shortTitle(id)
    attempt.textContent = tryLabel(id)
    if (!opened) fill(cover, vignette(id), h('p', { class: 'watch-loading', role: 'status' }, 'Getting the film ready…'))
  }
  function writeWords(cut: Cut): void {
    const { say, dua: id } = cut.words
    caption.textContent = say
    caption.hidden = say === ''
    const shown = id ? filmDua(id) : null
    dua.hidden = !shown
    root.classList.toggle('has-dua', shown !== null)
    if (shown) {
      fill(dua, h('div', { class: 'watch-dua-head' }, h('h2', {}, shown.title), quranLine(shown.id)), ...duaWords(shown, { inPart: shown.inPart }),
        h('span', { class: 'watch-more', 'aria-hidden': 'true' }, h('span', {}, 'More below', icon('down'))))
    } else dua.replaceChildren()
    panel.scrollTop = dua.scrollTop = 0
  }

  // --- While the film plays, a phone shows only the picture, the words and Pause. The rest comes back with a pause or a key.
  let early = true
  let given: Element | null = null                                  // focus that the film moved by itself, so it tells nothing about a keyboard
  let opening = 0
  const settle = (): void => {
    const focused = root.querySelector(':focus-visible')
    root.classList.toggle('is-quiet', !early && !byKey && now !== null && now.playing && !now.held && (focused === null || focused === given))
  }
  const giveFocus = (move: () => void): void => { move(); given = byKey ? null : document.activeElement; settle() }
  const refocused = (e: FocusEvent): void => { if (e.target !== given) given = null; settle() }
  root.addEventListener('focusin', refocused)
  root.addEventListener('focusout', () => setTimeout(settle))      // after the focus has arrived where it goes
  for (const type of ['keydown', 'pointerdown']) document.addEventListener(type, settle, true)

  // --- What the words cover. Measured whenever a part changes size, and told only when it is different.
  let told = ''
  const scroller = (): HTMLElement | null =>
    [panel, dua].find((el) => el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY === 'auto' && el.clientHeight > 0) ?? null
  const markMore = (): void => {
    const el = scroller()
    root.classList.toggle('has-more', el !== null && el.scrollTop + el.clientHeight < el.scrollHeight - 12)
  }
  const measure = (): void => {
    const all = root.getBoundingClientRect(), free = scene.getBoundingClientRect(), box = dua.getBoundingClientRect()
    const beside = !dua.hidden && box.top < free.bottom && box.left > free.left && box.left < free.right // the dua card stands on the picture
    root.classList.remove('is-long')                                // its strip needs room too, so measure without it
    const longer = scroller()
    root.classList.toggle('is-long', longer !== null)
    for (const el of [panel, dua]) {
      if (el === longer) { el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Words of this part') } else for (const a of ['tabindex', 'role', 'aria-label']) el.removeAttribute(a)
    }
    markMore()
    const layout = {
      top: Math.round(card.getBoundingClientRect().bottom - free.top),
      bottom: Math.round(all.bottom - free.bottom), right: Math.round(all.right - (beside ? box.left : free.right)), scrolls: longer !== null && !dua.hidden,
    }
    const key = JSON.stringify(layout)
    if (key === told) return
    told = key
    props.onLayout(layout)
  }
  const sizes = new ResizeObserver(measure)
  for (const el of [root, scene, card, panel, dua, caption]) sizes.observe(el)
  for (const el of [panel, dua]) el.addEventListener('scroll', markMore, { passive: true })

  // --- Options and keys
  const again = (): void => { props.onSeek(0); if (!now?.playing) props.onToggle() }
  const change = (next: Parameters<WatchProps['onSettings']>[0]): void => {
    const { arabicSize: size, pilgrim: who, ...rest } = next
    pilgrim = who ?? pilgrim
    film = { ...film, ...rest }
    arabicSize = size ?? arabicSize
    props.onSettings(next)
  }
  function openOptions(): void {
    if (options) return
    const goOn = now ? now.playing : true                           // the film went on before, so it goes on after
    props.onPause()
    live.hold(true)
    const close = (then?: () => void): void => { giveFocus(() => options?.dispose()); options = null; live.hold(false); then?.() }
    options = showWatchOptions(host, { pilgrim, film, arabicSize }, {
      onChange: change,
      onAgain: () => close(again),
      onText: () => close(() => props.onText(stepId)),
      onClose: () => close(() => { if (goOn) props.onToggle() }),
    })
  }
  const nextSpeed = (): void => {
    const speed = SPEED_ORDER[(SPEED_ORDER.indexOf(film.speed) + 1) % SPEED_ORDER.length]!
    change({ speed })
    live.announce(`Speed: ${SPEED_NAMES[speed]}`)
  }
  const keys: Record<string, () => void> = {
    ' ': props.onToggle, k: props.onToggle, ArrowLeft: props.onBack, ArrowRight: props.onNext, r: again, s: nextSpeed, t: () => props.onTry(stepId), Escape: props.onClose,
  }
  const pressed = (e: KeyboardEvent): void => {
    if (options || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.key === ' ' && e.target instanceof Element && e.target.closest('button')) return // the button answers by itself
    const act = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]
    if (!act) return
    e.preventDefault()
    act()
  }
  document.addEventListener('keydown', pressed)

  let state = ''
  const writePlay = (playing: boolean, held: boolean): void => {
    const next = held ? 'Go on' : playing ? 'Pause' : 'Play'
    if (next === state) return
    state = next
    fill(playIcon, icon(playing ? 'pause' : 'play'))
    playWord.textContent = next
    play.classList.toggle('btn-main', held)
    if (held) live.announce('The film waits here. Choose Go on')
  }

  writeStep(stepId)
  writePlay(true, false)
  host.append(root)
  giveFocus(() => play.focus({ preventScroll: true }))
  measure()

  return {
    shot(cut) {
      const { step, note } = cut.shot
      const newStep = words === null || step !== stepId
      if (newStep) writeStep(step)
      count.dataset.note = note ?? ''
      // Quick shots keep the words of the shot before, so they are not written or announced again.
      if (cut.words !== words) {
        words = cut.words
        writeWords(cut)
        live.announce(`${newStep ? `${stepText(step).title}. ` : ''}${spoken(timeline, cut)}`)
      } else if (newStep) live.announce(stepText(step).title)
      measure()
    },
    time(next) {
      now = next
      writePlay(next.playing, next.held)
      settle()
      const { count: c } = next
      band.el.hidden = c === null
      if (c) {
        band.set(c.done, c.total)
        const text = unitCount(c.label, c.done, c.total)
        if (count.textContent !== text) fill(count, `${c.done} of ${c.total}`, h('span', { class: 'watch-unit' }, text.slice(`${c.done} of ${c.total}`.length)))
      } else if (count.textContent !== count.dataset.note) count.textContent = count.dataset.note ?? ''
      count.hidden = count.textContent === ''
      const clockText = `${clock(next.seconds)} of ${clock(Math.round(timeline.seconds))}`
      if (time.textContent !== clockText) time.textContent = clockText
      parts.forEach(({ el, fillBar }, i) => {
        const { start, end } = steps[i]!
        fillBar.style.setProperty('scale', `${Math.min(1, Math.max(0, (next.seconds - start) / (end - start))).toFixed(3)} 1`)
        if (i === next.step) el.setAttribute('aria-current', 'step')
        else el.removeAttribute('aria-current')
      })
    },
    cover(on) {
      if (on && opened) cover.replaceChildren()
      if (!on && !opened) {
        opened = true
        opening = window.setTimeout(() => { early = false; settle() }, SHOW_ALL)
      }
      cover.classList.toggle('off', !on)
    },
    waiting(on) {
      if (!opened) return                                           // the still picture already says so
      late.hidden = !on
      root.classList.toggle('is-late', on)
      measure()
      if (on) live.announce('Getting the place ready')
    },
    dispose() {
      clearTimeout(opening)
      for (const type of ['keydown', 'pointerdown']) document.removeEventListener(type, settle, true)
      document.removeEventListener('keydown', pressed)
      sizes.disconnect()
      options?.dispose()
      root.remove()
    },
  }
}
