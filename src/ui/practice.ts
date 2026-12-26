// Practising the words of a dua. What is asked, and what is never cut, is decided in src/extras/practice.ts.
import { dua, type ShownDua } from '../content/index.ts'
import { exercisesFor, offered, type Exercise, type Phrase } from '../extras/practice.ts'
import type { PracticeProps, Screen } from './contract.ts'
import { button, fill, h, mount, title, type Child } from './dom.ts'
import { duaWords, quranLine, sayLine } from './dua.ts'
import { icon, iconButton } from './icons.ts'
import { createLive } from './live.ts'

const LATER = 2000                                                  // milliseconds that "This comes later" shows

const shown = (id: string): ShownDua => {
  const found = dua(id)
  if (found.status === 'checking') throw new Error(`${id} has no text to practise`)
  return found
}
/** One phrase, whole, with its own marks and comma. */
const phrase = (part: Phrase): HTMLElement => h('span', { class: 'phrase', lang: 'ar', dir: 'rtl' }, part.arabic)

export function showPractice(host: HTMLElement, props: PracticeProps): Screen {
  const live = createLive()
  const body = h('div', { class: 'practice-body' })
  const all = props.duas.flatMap((id) => exercisesFor(id))
  let at = 0
  let choices: HTMLElement[] = []
  let timers: ReturnType<typeof setTimeout>[] = []

  const screen = mount(host, h('main', { class: 'screen practice' }, h('div', { class: 'bar' }, iconButton('back', 'Back', props.onClose)),
    h('div', { class: 'practice-page' }, title('Practise the words'), body), live.el))
  const clear = (): void => { timers.forEach(clearTimeout); timers = [] }

  /** `result` takes the focus, so it is read first. Praise is for learning, never for the dua. */
  function finish(exercise: Exercise, result: string): void {
    clear()
    choices = []
    const last = at === all.length - 1
    const words = shown(exercise.dua)
    const line = h('p', { class: 'right-answer', tabindex: -1 }, icon('tick'), h('span', {}, result))
    fill(body, h('h2', {}, words.title), line, h('div', { class: 'practice-words' }, quranLine(words.id), ...duaWords(words)),
      last && h('p', {}, 'You have been through all the words here.'),
      h('div', { class: 'stack' },
        last ? button('Done', props.onClose, 'btn-main') : button('Another one', () => start(at + 1), 'btn-main'),
        last ? button('Start again', () => start(0)) : button('Done', props.onClose)))
    line.focus({ preventScroll: true })
    body.parentElement?.scrollIntoView()
    if (all[at + 1]?.dua !== exercise.dua) props.onDone(exercise.dua)
  }

  function inOrder(exercise: Extract<Exercise, { kind: 'next' }>): void {
    const { phrases } = exercise
    let placed = 1
    const line = h('div', { class: 'practice-words growing' })
    const list = h('div', { class: 'stack' })
    const showMe = button('Show me', () => place(true))
    const place = (helped: boolean): void => {
      const added = phrases[placed++]!
      if (placed === phrases.length) return finish(exercise, 'The words are all in place.')
      live.announce(`${added.say.replace(/,$/, '')}. In place`)
      draw()
      if (!helped) choices[0]?.focus({ preventScroll: true })
    }
    const wrong = (choice: HTMLButtonElement): void => {
      if (choice.classList.contains('later')) return
      choice.classList.add('later')
      live.announce('This comes later')
      const note = h('span', { class: 'later-note', 'aria-hidden': 'true' }, 'This comes later')
      choice.append(note)
      timers.push(setTimeout(() => { choice.classList.remove('later'); note.remove() }, LATER))
    }
    const draw = (): void => {
      clear()
      const now = phrases.slice(0, placed)
      fill(line, h('p', { class: 'line', lang: 'ar', dir: 'rtl' }, ...now.flatMap((part, i): Child[] => [i > 0 && ' ', phrase(part)])), sayLine(now.map((part) => part.say).join(' ')))
      choices = offered(phrases, placed).map((i, n) => {
        const part = phrases[i]!
        const choice: HTMLButtonElement = h('button', { class: 'btn pick', 'aria-keyshortcuts': n + 1, 'aria-label': part.say, click: () => (part.arabic === phrases[placed]!.arabic ? place(false) : wrong(choice)) },
          phrase(part), h('span', { class: 'say', lang: 'ar-Latn' }, part.say))
        return choice
      })
      fill(list, ...choices)
    }
    draw()
    fill(body, h('h2', { tabindex: -1 }, shown(exercise.dua).title), line, h('h3', {}, 'What comes next?'), list, showMe)
  }

  function pick(exercise: Extract<Exercise, { kind: 'meaning' | 'when' }>): void {
    const words = shown(exercise.dua)
    const meaning = exercise.kind === 'meaning'
    const right = meaning ? 'That is what the words mean.' : `We say it here: ${words.title}.`
    choices = exercise.choices.map((id, n) => {
      const other = shown(id)
      const choice: HTMLButtonElement = h('button', { class: 'btn pick', 'aria-keyshortcuts': n + 1, click: () => {
        if (id === exercise.dua) return finish(exercise, right)
        if (choice.hasAttribute('aria-disabled')) return
        choice.setAttribute('aria-disabled', 'true')
        const text = meaning ? `That is the meaning of another dua: ${other.title}.` : 'Another dua is said there.'
        choice.append(h('span', { class: 'pick-note' }, text))
        live.announce(text)
      } }, h('span', {}, meaning ? other.meaning : other.title))
      return choice
    })
    // For "When do we say it?" the title would give the answer away.
    fill(body, meaning && h('h2', { tabindex: -1 }, words.title), h('div', { class: 'practice-words' }, quranLine(words.id), ...duaWords(words, { meaning: !meaning })),
      h(meaning ? 'h3' : 'h2', meaning ? {} : { tabindex: -1 }, meaning ? 'What does it mean?' : 'When do we say it?'), h('div', { class: 'stack' }, ...choices),
      button('Show me', () => finish(exercise, right)))
  }

  function start(index: number): void {
    at = index
    clear()
    const exercise = all[at]!
    if (exercise.kind === 'next') inOrder(exercise)
    else pick(exercise)
    if (index > 0 || body.contains(document.activeElement)) body.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    body.parentElement?.scrollIntoView()
  }
  const pressed = (e: KeyboardEvent): void => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !/^[1-3]$/.test(e.key)) return
    const choice = choices[Number(e.key) - 1]
    if (choice) { choice.focus({ preventScroll: true }); choice.click() }
  }
  document.addEventListener('keydown', pressed)

  if (all.length > 0) start(0)
  else fill(body, h('p', {}, 'Finish a step that has a dua, and you can practise it here.'), button('Back', props.onClose))
  return { dispose() { clear(); document.removeEventListener('keydown', pressed); screen.dispose() } }
}
