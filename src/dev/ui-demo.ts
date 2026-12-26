// Development only. Every screen and state of the interface, with an invented save and a painted stand-in for the 3D view.
// Open /dev/ui.html for the list, or /dev/ui.html#name for one state. Browser Back returns to the list.
import { content } from '../content/index.ts'
import { timelineOf, type Cut } from '../film/film.ts'
import { FILMS } from '../film/shots.ts'
import { practiceFor } from '../extras/practice.ts'
import { JOURNEYS } from '../journey/plans.ts'
import type { DuaRef, Hud, JourneyId, SaveV1 } from '../types.ts'
import { ui } from '../ui/index.ts'
import type { IntroProps, StartProps } from '../ui/contract.ts'

const app = document.querySelector<HTMLElement>('#app')!
const params = new URLSearchParams(location.search)

const save = (umrah: string[], hajj: string[], current: { umrah?: string; hajj?: string } = {}): SaveV1 => ({
  version: 1, last: null, pilgrim: 'nadia', leaveMinaOn: '12',
  journeys: { umrah: { current: current.umrah ?? null, done: umrah }, hajj: { current: current.hajj ?? null, done: hajj } },
  settings: { motion: params.has('still') ? 'reduced' : 'system', quality: 'auto', arabicSize: params.has('large') ? 'large' : 'standard', stick: 'right' },
})
const fresh = save([], [])
const midway = save(['U1', 'U2'], [], { umrah: 'U3' })
const umrahDone = save([...JOURNEYS.umrah], ['H0', ...JOURNEYS.umrah, 'H1', 'H2'], { hajj: 'H3' })

/** Shows what was called, and proves that callbacks arrive. */
const log = (name: string) => (...args: unknown[]): void => {
  console.info(`demo: ${name}`, ...args)
  document.body.dataset.last = [name, ...args.map(String)].join(' ')
}

function backdrop(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'Pretend 3D view')
  canvas.style.setProperty('position', 'fixed')
  canvas.style.setProperty('inset', '0')
  const paint = (): void => {
    const [w, h] = [innerWidth, innerHeight]
    canvas.width = w
    canvas.height = h
    const g = canvas.getContext('2d')!
    const box = (colour: string, x: number, y: number, bw: number, bh: number): void => { g.fillStyle = colour; g.fillRect(x * w, y * h, bw * w, bh * h) }
    box('#BFE0EE', 0, 0, 1, 1)
    box('#C3CAD3', 0, 0.22, 1, 0.16)
    box('#DCE5EA', 0, 0.36, 1, 0.64)
    box('#1C1C22', 0, 0.12, 0.44, 0.42)
    box('#C9A227', 0, 0.2, 0.44, 0.035)
    g.fillStyle = '#1E6B52'
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w * (0.64 + i * 0.055), h * (0.66 - i * 0.055), 7 - i, 0, 7); g.fill() }
    g.fillStyle = '#7A3B6B'
    g.fillRect(w * 0.6 - 15, h * 0.7 - 62, 30, 62)
    g.fillStyle = '#BFE0EE'
    g.beginPath(); g.arc(w * 0.6, h * 0.7 - 74, 14, 0, 7); g.fill()
  }
  paint()
  addEventListener('resize', paint)
  canvas.addEventListener('pointerdown', log('canvas touched'))
  return canvas
}

const start = (props: Partial<StartProps>) => (): void => void ui.showStart(app, {
  save: fresh, notice: null, resume: null, umrahDone: false,
  onContinue: log('continue'), onWatch: log('watch'), onBook: null, onChoose: log('choose'), onSettings: () => settings(), onAbout: () => about(), ...props,
})
const settings = (): void => { const page = ui.showSettings(app, { save: midway, onChange: log('change'), onReset: log('reset'), onClose: () => page.dispose() }) }
const about = (): void => { const page = ui.showAbout(app, () => page.dispose()) }
const intro = (stepId: string, props: Partial<IntroProps> = {}) => (): void => {
  const journey: JourneyId = stepId.startsWith('H') ? 'hajj' : 'umrah'
  ui.showIntro(app, {
    journey, stepId, index: JOURNEYS[journey].indexOf(stepId), count: JOURNEYS[journey].length, pilgrim: 'nadia', playable: stepId !== 'H0', canWalk: true,
    onStart: log('start'), onText: log('text'), onMap: log('map'), ...props,
  })
}
const learned = (journey: JourneyId, stepId: string, found: string[] = []) => (): void => {
  const order = JOURNEYS[journey]
  ui.showLearned(app, { journey, stepId, next: order[order.indexOf(stepId) + 1] ?? null, onNext: log('next'), onMap: log('map'), onAgain: log('again'), onPractise: practiceFor([stepId]).length > 0 ? log('practise') : null, found, onBook: log('book') })
}
const map = (journey: JourneyId, data: SaveV1) => (): void => void ui.showMap(app, {
  journey, order: JOURNEYS[journey], save: data, current: data.journeys[journey].current, onPlay: log('play'), onWatch: log('watch'), onBook: log('book'), onHome: log('home'), onSettings: settings,
})
const LONG_CAPTION = content.steps.U3!.note!
const marks = [{ label: 'Black Stone', turn: 0 }, { label: 'Yemeni Corner', turn: 0.75 }]

function hud(set: (hud: Hud) => void, stepId = 'U3') {
  return (): void => {
    app.append(backdrop())
    const view = ui.createHud(app, { journey: 'umrah', stepId, pilgrim: 'nadia' })
    wire(view)
    set(view)
  }
}
function textHud(set: (hud: Hud) => void, canWalk = true, stepId = 'U3') {
  return (): void => {
    const view = ui.createTextHud(app, { journey: 'umrah', stepId, pilgrim: 'nadia', canWalk })
    wire(view)
    set(view)
  }
}
function wire(view: Hud): void {
  let grouped = false
  for (const event of ['act', 'doForMe', 'map', 'talbiyah'] as const) view.on(event, log(event))
  view.on('group', () => { grouped = !grouped; view.setGroup(grouped); log('group')(grouped) })
  view.on('menu', () => {
    const page = ui.showMenu(app, {
      stepId: 'U3', said: view.said(), inWords: false, canWalk: true, onSettings: settings, onRestart: log('restart'), onText: log('text'), onMap: log('map'), onClose: () => page.dispose(),
    })
  })
  Object.assign(window, { hud: view })
}
const tawaf = (view: Hud): void => {
  view.setGoal('Go to the Yemeni Corner', 18)
  view.setGoalArrow(0.6)
  view.setProgress('Circuits', 2, 7)
  view.setDial({ done: 2, total: 7, turn: 0.52, marks })
}
const popup = (ref: DuaRef) => hud((view) => { tawaf(view); void view.showDua(ref, 'full').then(log('closed')) })

type FilmNow = { open?: boolean; held?: boolean; playing?: boolean; done?: number; late?: boolean; options?: boolean }
/** One moment of a film: the first shot that `find` accepts. */
const film = (journey: JourneyId, find: (cut: Cut) => boolean, { open = true, held = false, playing = !held, done = 2, late = false, options = false }: FilmNow = {}) => (): void => {
  app.append(backdrop())
  const timeline = timelineOf(FILMS[journey])
  const cut = timeline.cuts.find(find)!
  const step = timeline.steps.findIndex((s) => s.stepId === cut.shot.step)
  const { count } = cut.shot
  const tell = (now: { playing: boolean; held: boolean }): void => screen.time({
    seconds: cut.start + 2, speed: 1, ended: false, step, count: count ? { label: count.label, done, total: count.total } : null, ...now,
  })
  let going = playing
  const screen = ui.showWatch(app, {
    journey, timeline, pilgrim: 'nadia', film: { speed: 'normal', wait: held }, arabicSize: params.has('large') ? 'large' : 'standard',
    onToggle: () => { going = !going; tell({ playing: going, held: false }); log('toggle')() },
    onNext: log('next'), onBack: log('back'), onSeek: log('seek'), onPause: () => { going = false; tell({ playing: false, held: false }); log('pause')() },
    onSettings: (change) => log('settings')(JSON.stringify(change)), onTry: log('try'), onText: log('text'), onClose: log('close'),
    onLayout: (layout) => { document.body.dataset.layout = JSON.stringify(layout) },
  })
  screen.shot(cut)
  tell({ playing, held })
  if (open) screen.cover(false)
  if (late) screen.waiting(true)
  Object.assign(window, { film: { screen, timeline, tell } })
  if (options) document.querySelector<HTMLButtonElement>('.watch-top .btn:last-child')?.click()
}
const words = (id: string) => (cut: Cut): boolean => cut.shot.dua === id
const story = (journey: JourneyId, stepId: string | null, no3d = false) => (): void => void ui.showStory(app, {
  journey, timeline: timelineOf(FILMS[journey]), stepId, notice: no3d ? 'The 3D picture could not be shown, so here is the film in words.' : null,
  onTry: log('try'), onWatch: no3d ? null : log('watch'), onClose: log('close'),
})
const filmEnd = (journey: JourneyId, resume: string | null) => (): void => void ui.showFilmEnd(app, {
  journey, resume, onWalk: log('walk'), onOther: log('other'), onAgain: log('again'), onStep: log('step'), onClose: log('close'),
})

const met = { seen: ['L1', 'L2', 'L3'], met: ['P1', 'P2', 'P10'], practised: ['D03'] }
const book = (data: SaveV1, stepId: string | null = null) => (): void => void ui.showBook(app, {
  steps: JOURNEYS.hajj.filter((id) => id !== 'H0'), save: data, stepId, onPractise: log('practise'), onStart: log('start'), onClose: log('close'),
})
const practice = (...duas: string[]) => (): void => void ui.showPractice(app, { duas, onDone: log('done'), onClose: log('close') })
const press = (label: string): void => [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(label))?.click()
const meet = (id: string, { again = false, answer = '' } = {}) => hud((view) => {
  tawaf(view)
  void ui.showMeeting(app, content.people[id]!, again).then(log('met'))
  if (answer) press(answer)
})

const states: Record<string, () => void> = {
  'start': start({}),
  'start-saved': start({ save: midway, resume: { journey: 'umrah', stepId: 'U3' } }),
  'start-umrah-done': start({ save: umrahDone, resume: { journey: 'hajj', stepId: 'H3' }, umrahDone: true }),
  'start-blocked': start({ notice: 'blocked' }),
  'start-unreadable': start({ notice: 'unreadable' }),
  'start-newer': start({ notice: 'newer' }),
  'pilgrims': () => void ui.showPilgrims(app, { current: null, onBegin: log('begin'), onBack: log('back') }),
  'pilgrims-chosen': () => void ui.showPilgrims(app, { current: 'hana', onBegin: log('begin'), onBack: log('back') }),
  'map-umrah': map('umrah', midway),
  'map-hajj': map('hajj', umrahDone),
  'map-hajj-first': map('hajj', save([], ['H0', 'U1'], { hajj: 'U2' })),
  ...Object.fromEntries(JOURNEYS.hajj.map((id) => [`intro-${id}`, intro(id)])),
  'intro-U3-man': intro('U3', { pilgrim: 'sami' }),
  'intro-no-3d': intro('U3', { canWalk: false }),
  ...Object.fromEntries(['U1', 'U3', 'U5'].map((id) => [`learned-${id}`, learned('umrah', id)])),
  'learned-hajj-U7': learned('hajj', 'U7'),
  'learned-last': learned('hajj', 'H9'),
  'completion-umrah': () => void ui.showCompletion(app, { journey: 'umrah', onHajj: log('hajj'), onBook: log('book'), onWatch: log('watch'), onMap: log('map'), onHome: log('home') }),
  'completion-hajj': () => void ui.showCompletion(app, { journey: 'hajj', onHajj: log('hajj'), onBook: log('book'), onWatch: log('watch'), onMap: log('map'), onHome: log('home') }),
  'settings': () => { map('umrah', midway)(); settings() },
  'about': () => { start({})(); about() },
  'menu': hud((view) => { tawaf(view); document.querySelector<HTMLButtonElement>('.hud-menu')?.click() }),
  'ask-side': hud((view) => {
    tawaf(view)
    void ui.ask(app, { title: 'Which side is the Kaaba on?', choices: [{ id: 'left', label: 'Kaaba on my left' }, { id: 'right', label: 'Kaaba on my right' }] }).then(log('answer'))
  }),
  'ask-again': hud((view) => {
    tawaf(view)
    const question = { title: 'Which side is the Kaaba on?', choices: [{ id: 'left', label: 'Kaaba on my left' }, { id: 'right', label: 'Kaaba on my right' }] }
    void ui.ask(app, question).then(() => ui.ask(app, { ...question, text: 'Try the other side. The Kaaba stays on your left.' })).then(log('answer'))
    document.querySelector<HTMLButtonElement>('.choice:last-child')?.click()
  }),
  'ask-leave': hud((view) => {
    tawaf(view)
    void ui.ask(app, { title: 'Leave tawaf?', text: 'You will start its circuits again.', choices: [{ id: 'cancel', label: 'Stay' }, { id: 'leave', label: 'Leave' }] }).then(log('answer'))
  }),
  'hud-tawaf': hud((view) => { tawaf(view); view.setAction('Point and say Allahu akbar') }),
  'hud-hint': hud((view) => { tawaf(view); view.hint('Turn around. The Kaaba stays on your left.') }),
  'hud-caption': hud((view) => {
    tawaf(view); view.setAction('Point and say Allahu akbar'); view.setGroup(true)
    view.say('There are no set words for each circuit. Make your own dua.')
  }),
  'hud-game': hud((view) => { tawaf(view); view.setGoal('Circuit 3: the Kaaba stays on your left'); view.setGoalArrow(null); view.setTalbiyah(false); view.say(LONG_CAPTION) }),
  'hud-before-start': hud((view) => { view.setProgress('Circuits', 0, 7); view.setDial({ done: 0, total: 7, turn: 0, marks }); view.setGoal('Go to the Black Stone line', 24); view.setGoalArrow(0.4); view.setTalbiyah(true) }),
  'hud-most': hud((view) => {
    tawaf(view); view.setGoal('Go to the place behind Maqam Ibrahim', 18); view.setTalbiyah(true); view.setAction('Point and say Allahu akbar')
    void view.showDua({ dua: 'D07' }, 'strip'); view.hint(LONG_CAPTION)
  }),
  'hud-chips': hud((view) => { view.setProgress('Lengths', 1, 7); view.setGoal('Go to Safa', 40); view.setTalbiyah(true); void view.showDua({ dua: 'D07' }, 'strip') }, 'U6'),
  'hud-round-done': hud((view) => { tawaf(view); view.setProgress('Circuits', 7, 7); view.setDial({ done: 7, total: 7, turn: 0, marks }); view.setGoal(null) }),
  'hud-count-only': hud((view) => { view.setProgress('Pebbles', 7, 7) }, 'H4'),
  'hud-empty': hud((view) => { view.setTalbiyah(true) }, 'H4'),
  'hud-strip': hud((view) => { tawaf(view); void view.showDua({ dua: 'D08' }, 'strip') }),
  'hud-strip-long': hud((view) => { tawaf(view); view.setDial(null); view.setProgress('Lengths', 1, 7); void view.showDua({ dua: 'D11' }, 'strip') }, 'U6'),
  'hud-strip-companion': hud((view) => { view.setProgress('Lengths', 1, 7); view.setGoal('Walk to Marwah', 40); void view.showDua({ dua: 'D12' }, 'strip') }, 'U6'),
  'hud-talbiyah': hud((view) => { view.setGoal('Go to the washing place and get ready', 12); view.setGoalArrow(-1.2); view.setTalbiyah(true); view.setAction('Wash') }, 'U1'),
  'hud-no-label': hud((view) => { view.setProgress('', 0, 2); view.setGoal('Go to the washing place', 9); view.setAction('Wash') }, 'U1'),
  'hud-pebbles': hud((view) => { view.setGoal('Go to the middle pillar', 31); view.setProgress('Pebbles', 9, 21); view.setAction('Throw a pebble') }, 'H8'),
  'text-tawaf': textHud((view) => { tawaf(view); view.say('You are back at the Black Stone line.'); view.setAction('Next: walk circuit 3') }),
  'text-strip': textHud((view) => { tawaf(view); view.hint('Say Allahu akbar when you reach the line.'); void view.showDua({ dua: 'D08' }, 'strip') }),
  'text-no-3d': textHud((view) => { view.setGoal('Go to the washing place'); view.setTalbiyah(true) }, false, 'U1'),
  ...Object.fromEntries(Object.keys(content.duas).map((id) => [`dua-${id}`, popup({ dua: id })])),
  'film-caption': film('umrah', (c) => c.words.dua === null && c.words.say !== '' && !c.shot.count),
  'film-count': film('umrah', (c) => c.shot.count !== undefined && c.words.dua === null),
  'film-long': film('umrah', words('D03')),
  'film-part': film('umrah', words('D11')),
  'film-held': film('umrah', words('D09'), { held: true }),
  'film-quran-count': film('umrah', words('D08')),
  'film-sacrifice': film('hajj', words('D15')),
  'film-H0': film('hajj', (c) => c.shot.step === 'H0'),
  'film-late': film('umrah', words('D05'), { late: true }),
  'film-loading': film('umrah', () => true, { open: false }),
  'film-options': film('umrah', words('D03'), { options: true }),
  'meet-question': meet('P2'),
  'meet-hint': meet('P1', { answer: 'After I pass' }),
  'meet-right': meet('P2', { answer: '7' }),
  'meet-words': meet('P9'),
  'meet-again': meet('P11', { again: true }),
  'meet-long': meet('P11'),
  'sight': hud((view) => { tawaf(view); void ui.showSight(app, content.places.L8!).then(log('seen')) }),
  'practice-next': practice('D11'),
  'practice-later': () => { practice('D03')(); [...document.querySelectorAll<HTMLButtonElement>('.pick')].find((b) => !b.textContent?.includes('labbayka lā sharīka laka'))?.click() },
  'practice-meaning': practice('D05'),
  'practice-meaning-wrong': () => { practice('D08')(); press('for some') ; press('Safa and Marwah are') },
  'practice-when': () => { practice('D05')(); press('Show me'); press('Another one') },
  'practice-companion': practice('D12'),
  'practice-done': () => { practice('D03')(); press('Show me'); press('Show me'); press('Show me') },
  'practice-last': () => { practice('D12')(); press('Show me') },
  'practice-empty': practice(),
  'book-empty': book(fresh),
  'book-one': book({ ...save(['U1'], [], { umrah: 'U2' }), last: 'umrah', book: { seen: ['L1'], met: ['P1'], practised: [] } }),
  'book-many': book({ ...umrahDone, last: 'hajj', book: met }),
  'book-page': book({ ...umrahDone, last: 'hajj', book: met }, 'U3'),
  'learned-found': learned('umrah', 'U1', ['L1', 'P1']),
  'start-book': start({ save: midway, resume: { journey: 'umrah', stepId: 'U3' }, onBook: log('book') }),
  'text-extras': textHud((view) => { view.setGoal('Go to the Black Stone line'); view.setExtras([{ id: 'P2', label: 'Talk to Kamal and Noor' }, { id: 'L2', label: 'Look closer: The House' }], log('extra')) }, true, 'U2'),
  'story': story('umrah', null),
  'story-hajj': story('hajj', 'H2'),
  'story-no-3d': story('umrah', 'U1', true),
  'film-end-umrah': filmEnd('umrah', null),
  'film-end-hajj': filmEnd('hajj', 'H3'),
  'map-watch': () => { map('umrah', midway)(); [...document.querySelectorAll<HTMLButtonElement>('.screen button')].find((b) => b.textContent?.includes(content.steps.U6!.title))?.click() },
  'dua-checking': () => {
    content.duas.TEST = { id: 'TEST', title: 'An example still being checked', status: 'checking', statusNote: 'Still being checked.' }
    popup({ dua: 'TEST' })()
  },
  ...Object.fromEntries(Object.keys(content.none).map((key, i) => [`none-${i}`, popup({ none: key })])),
}

function show(): void {
  const name = decodeURIComponent(location.hash.slice(1))
  app.replaceChildren()
  ui.applySettings(fresh)
  const state = states[name]
  if (state) return state()
  const list = document.createElement('ul')
  list.append(...Object.keys(states).map((key) => {
    const link = document.createElement('a')
    link.href = `#${key}`
    link.textContent = key
    const item = document.createElement('li')
    item.append(link)
    return item
  }))
  app.append(list)
}
addEventListener('hashchange', () => location.reload())
Object.assign(window, { states: Object.keys(states), ui })
show()
