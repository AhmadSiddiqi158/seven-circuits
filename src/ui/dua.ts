// The dua pop-up and the small strip shown while walking.
import { content, noSetDua } from '../content/index.ts'
import type { ShownDua } from '../content/index.ts'
import type { DuaRef } from '../types.ts'
import { button, h, uid, type Child } from './dom.ts'
import { dialogTitle, openModal } from './dialog.ts'
import { icon } from './icons.ts'
import { companionLine, duaRows, isLong, quranLabel, refTitle, tidy, type Row } from './text.ts'
import { rowList } from './details.ts'

const label = (name: 'people' | 'hands' | 'hourglass' | 'book', text: string): HTMLElement =>
  h('p', { class: 'status' }, icon(name), h('span', {}, text))

/** Arabic exactly as content.json has it: each line is one unbroken block. */
export const arabicBlock = (lines: string[], long: boolean): HTMLElement =>
  h('div', { class: long ? 'arabic long' : 'arabic' }, ...lines.map((line) => h('p', { lang: 'ar', dir: 'rtl' }, line)))
export const sayLine = (text: string): HTMLElement => h('p', { class: 'say', lang: 'ar-Latn' }, text)

/**
 * The words themselves, for the pop-up, the film and the film in words, so they always carry the same labels.
 * `inPart` marks the one dua that the film shows only the beginning of. Practice leaves the meaning out while it asks for it.
 */
export function duaWords(dua: ShownDua, { inPart = false, meaning = true } = {}): Child[] {
  return [
    dua.status === 'companion' && h('div', { class: 'companion' }, label('people', 'Words of a companion'), h('p', {}, companionLine(dua))),
    inPart && h('p', { class: 'soft part' }, 'Part of the words. The rest is in the step.'),
    saidByAnother(dua) && h('p', { class: 'soft' }, 'The person who does it says:'),
    arabicBlock(dua.arabic, isLong(dua)),
    sayLine(dua.say),
    meaning && h('p', { class: 'meaning' }, dua.meaning),
  ]
}
/** The pilgrim does not say this one: the person appointed for the sacrifice does. */
const saidByAnother = (dua: ShownDua): boolean => dua.id === 'D15'
export const quranLine = (id: string): HTMLElement | null => { const text = quranLabel(id); return text ? label('book', text) : null }

type View = { title: string; body: Child[]; details: Row[]; button: string }

function view(ref: DuaRef): View {
  if ('none' in ref) {
    const entry = noSetDua(ref.none)
    return {
      title: refTitle(ref), button: 'I made my own dua',
      body: [h('p', { class: 'status' }, icon('hands'), h('span', {}, ref.none)), h('p', { class: 'meaning big' }, tidy(entry.says))],
      details: [{ label: 'Source', text: tidy(entry.basis) }],
    }
  }
  const dua = content.duas[ref.dua]
  // An unknown ID is treated like an unchecked one, so nothing unverified can appear.
  if (!dua || dua.status === 'checking') {
    return {
      title: dua?.title ?? 'A dua', button: 'Go on', details: [],
      body: [h('div', { class: 'checking' }, label('hourglass', 'Still being checked'), h('p', {}, 'We do not show these words yet.'))],
    }
  }
  return {
    title: dua.title, button: saidByAnother(dua) ? 'I have read it' : 'I have said it', details: duaRows(dua),
    body: [quranLine(dua.id), ...duaWords(dua), dua.how && h('p', { class: 'how' }, tidy(dua.how))],
  }
}

export type Popup = { closed: Promise<void>; dispose(): void }

/** `mainButton` replaces "I have said it" when the words are opened only to read. */
export function openDua(host: HTMLElement, ref: DuaRef, mainButton?: string): Popup {
  const { title: name, body, details, button: usual } = view(ref)
  const heading = dialogTitle(name)
  const end = h('div', { class: 'end' })
  const more = h('div', { class: 'more-body', id: uid('more'), hidden: true }, details.length > 0 && rowList(details))
  const scroll = h('div', { class: 'modal-scroll', role: 'group', 'aria-labelledby': (heading.id = uid('dua')) }, heading, ...body, more, end)

  const cue = h('button', { class: 'cue', tabindex: -1, 'aria-hidden': 'true', click: () => scroll.scrollBy({ top: scroll.clientHeight * 0.7 }) },
    h('span', {}, 'More below'), icon('down'))
  const toggle = h('button', { class: 'btn btn-link', 'aria-expanded': 'false', 'aria-controls': more.id, click: () => {
    more.hidden = !more.hidden
    toggle.setAttribute('aria-expanded', String(!more.hidden))
    if (!more.hidden) more.scrollIntoView()
  } }, h('span', {}, 'More detail'), icon('down'))

  let finish = (): void => {}
  const closed = new Promise<void>((resolve) => { finish = resolve })
  const close = (): void => { watch.disconnect(); sizes.disconnect(); modal.dispose(); finish() }

  const modal = openModal(host, { className: 'sheet', title: heading, onEscape: close },
    scroll, h('div', { class: 'modal-foot' }, cue, button(mainButton ?? usual, close, 'btn-main'), details.length > 0 && toggle))

  // The cue shows while the end is out of sight. The scrolling area can take focus only when there is something to scroll.
  const watch = new IntersectionObserver(([entry]) => modal.el.classList.toggle('has-more', !entry?.isIntersecting), { root: scroll, rootMargin: '0px 0px 8px 0px' })
  watch.observe(end)
  const sizes = new ResizeObserver(() => {
    const overflows = scroll.scrollHeight > scroll.clientHeight + 4
    modal.el.classList.toggle('overflows', overflows)
    if (overflows) scroll.tabIndex = 0
    else scroll.removeAttribute('tabindex')
  })
  for (const el of [scroll, ...scroll.children]) sizes.observe(el)

  return { closed, dispose: close }
}

/** The short form. One button, so a tap anywhere on it opens the full pop-up. */
export function createStrip(ref: DuaRef, open: () => void): HTMLElement {
  const dua = 'dua' in ref ? content.duas[ref.dua] : null
  const shown = dua && dua.status !== 'checking' ? dua : null
  const words = 'none' in ref ? [h('span', { class: 'strip-say' }, tidy(noSetDua(ref.none).says))]
    : shown ? [
        ...shown.arabic.map((line) => h('span', { class: 'strip-arabic', lang: 'ar', dir: 'rtl' }, line)),
        h('span', { class: 'strip-say', lang: 'ar-Latn' }, shown.say),
      ]
    : [h('span', { class: 'strip-say' }, 'Still being checked. We do not show these words yet.')]
  return h('button', { class: `strip${shown && isLong(shown) ? ' long' : ''}`, click: open },
    h('span', { class: 'strip-title' }, icon(shown?.status === 'companion' ? 'people' : 'none' in ref ? 'hands' : 'book'),
      h('span', {}, refTitle(ref), shown?.status === 'companion' && h('span', { class: 'strip-note' }, ' (words of a companion)')),
      h('span', { class: 'strip-open' }, 'Open')),
    ...words)
}
