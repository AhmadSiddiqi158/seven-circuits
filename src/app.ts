// The flow between screens: start, pilgrim, map, intro, play, learned, completion.
import { content, step as stepText } from './content/index.ts'
import { practiceFor } from './extras/practice.ts'
import { createController, type Controller, type Stage } from './journey/controller.ts'
import { JOURNEYS } from './journey/plans.ts'
import { createTextStage } from './journey/text-stage.ts'
import { begun, timelineOf } from './film/film.ts'
import { SPEEDS } from './film/player.ts'
import { FILMS } from './film/shots.ts'
import { createWatch, type Watch } from './film/watch.ts'
import { createBack } from './state/back.ts'
import { bookEntries } from './extras/spots.ts'
import { clearJourney, isFinished, emptySave, enterInBook, markDone, markPlace, repair } from './state/save.ts'
import { createStore, type Box } from './state/store.ts'
import { HERE, IN_APP } from './platform.ts'
import type { Hud, JourneyId, PilgrimId, SaveV1 } from './types.ts'
import type { Screen } from './ui/contract.ts'
import { ui } from './ui/index.ts'
import type { Game } from './game.ts'

export async function startApp(root: HTMLElement, storage?: () => Box): Promise<void> {
  const canvasHost = root.appendChild(document.createElement('div'))
  canvasHost.className = 'world'
  const uiHost = root.appendChild(document.createElement('div'))
  uiHost.className = 'ui'

  const store = createStore(storage)
  let save = repair(store.load(), JOURNEYS)
  let screen: Screen | null = null
  let game: Game | null | undefined                                // undefined: not loaded; null: this browser has no 3D
  let loading: Promise<Game | null> | null = null
  let outdated = false                                              // a setting changed that the 3D view reads only once
  let turn = 0                                                      // goes up whenever a step ends
  let playing: { journey: JourneyId; stepId: string; controller: Controller; inWords: boolean; dispose(): void } | null = null
  let filming: { journey: JourneyId; stepId(): string; film(): Watch | null; dispose(): void } | null = null
  let found: string[] = []                                           // new in the travel book since this step was opened
  let page: Screen | null = null                                    // settings or About, open over a screen
  const back = createBack(history)
  addEventListener('popstate', () => { page?.dispose(); page = null; back.moved() })
  ui.applySettings(save)

  const keep = (next: SaveV1): void => { save = next; store.save(save) }
  const swap = (next: () => Screen): void => { screen?.dispose(); screen = null; screen = next() }
  const order = (journey: JourneyId): readonly string[] => JOURNEYS[journey]

  /** Three.js loads only when the first step opens, so the menus appear at once. */
  function getGame(): Promise<Game | null> {
    if (game !== undefined) return Promise.resolve(game)
    loading ??= loadGame().finally(() => { loading = null })
    return loading
  }
  async function loadGame(): Promise<Game | null> {
    let module: typeof import('./game.ts')
    try { module = await import('./game.ts') } catch (error) {
      console.warn('The 3D view did not load', error)
      return null                                                   // tried again next time
    }
    try {
      game = module.createGame(canvasHost, {
        settings: () => save.settings,
        onLost: () => {
          const now = playing
          if (now && !now.inWords) void play(now.journey, now.stepId, true, { notice: 'The 3D view stopped' })
          else if (filming) story(filming.journey, filming.stepId(), 'The 3D view stopped. Here is the rest in words.')
          setTimeout(dropGame)                                      // made afresh if the player walks again
        },
      })
    } catch (error) {
      console.warn('3D view is unavailable', error)
      game = null
    }
    return game
  }

  function dropGame(): void {
    game?.dispose()
    game = undefined
    outdated = false
  }

  function stop(): void {
    turn++
    playing?.dispose()
    playing = null
    filming?.dispose()
    filming = null
    for (const left of uiHost.querySelectorAll('.loading, dialog.ask, dialog.card')) left.remove() // a question, note or card of the step that ended
    if (outdated) dropGame()
    else game?.leave()
  }

  /** Says so when something takes longer than a moment. */
  async function patiently<T>(job: Promise<T>): Promise<T> {
    const mine = turn
    const note = document.createElement('p')
    note.className = 'loading'
    note.setAttribute('role', 'status')
    note.textContent = 'Getting the place ready…'
    const timer = setTimeout(() => { if (mine === turn) uiHost.append(note) }, 400)
    try { return await job } finally { clearTimeout(timer); note.remove() }
  }

  function home(): void {
    stop()
    back.at(0)
    const resume = (['hajj', 'umrah'] as const).flatMap((journey) => {
      const { current, done } = save.journeys[journey]
      return current && (done.length > 0 || save.last === journey) ? [{ journey, stepId: current }] : []
    }).sort((a) => (a.journey === save.last ? -1 : 1))[0] ?? null
    swap(() => ui.showStart(uiHost, {
      save, notice: store.notice, resume, umrahDone: isFinished(save, 'umrah', order('umrah')),
      onContinue: () => { if (resume) intro(resume.journey, resume.stepId) },
      onChoose: open,
      onWatch: (journey) => watch(journey),
      onBook: learned().length > 0 ? () => book(null, home, 1) : null,
      onSettings: settings,
      onAbout: () => { page = ui.showAbout(uiHost, closePage) },
    }))
  }

  function closePage(): void { page?.dispose(); page = null }

  function open(journey: JourneyId, from: 'go on' | 'H1' | 'U1' = 'go on'): void {
    const now = save.journeys[journey]
    // Someone who has just learned Umrah may begin Hajj on the 8th.
    const done = from === 'H1' ? order('hajj').slice(0, order('hajj').indexOf('H1')) : now.done
    const current = order(journey).find((s) => !done.includes(s)) ?? null
    keep({ ...save, last: journey, journeys: { ...save.journeys, [journey]: { ...now, done, current } } })
    begin(journey)
  }

  /** Asks who the player is, if they have not said yet, and then goes on. */
  function begin(journey: JourneyId, then = (): void => map(journey)): void {
    if (save.pilgrim) return then()
    stop()
    back.at(1, home)
    swap(() => ui.showPilgrims(uiHost, {
      current: save.pilgrim, onBack: home,
      onBegin: (pilgrim) => { keep({ ...save, pilgrim }); then() },
    }))
  }

  function map(journey: JourneyId): void {
    stop()
    back.at(1, home)
    swap(() => ui.showMap(uiHost, {
      journey, order: order(journey), save,
      // Someone who came straight from the film has not started yet: the first step is theirs.
      current: save.journeys[journey].current ?? order(journey).find((s) => !save.journeys[journey].done.includes(s)) ?? null,
      onPlay: (stepId) => intro(journey, stepId), onWatch: (stepId) => watch(journey, stepId), onHome: home, onSettings: settings,
      onBook: () => book(null, () => map(journey), 2),
    }))
  }

  // --- The travel book and practising ---

  /** Steps finished in either journey. */
  const learned = (): string[] => order('hajj').filter((id) => id !== 'H0' && (['umrah', 'hajj'] as const).some((j) => save.journeys[j].done.includes(id)))

  /** `leave` is where it was opened from, `depth` how many screens deep it is. */
  function book(stepId: string | null, leave: () => void, depth: number): void {
    stop()
    back.at(depth, leave)
    swap(() => ui.showBook(uiHost, {
      steps: order('hajj').filter((id) => id !== 'H0'), save, stepId, onClose: leave,
      onPractise: (id) => practise([id], () => book(id, leave, depth), depth + 1),
      onStart: () => open(save.last ?? 'umrah'),
    }))
  }
  function practise(steps: readonly string[], leave: () => void, depth: number): void {
    stop()
    back.at(depth, leave)
    swap(() => ui.showPractice(uiHost, { duas: practiceFor(steps), onDone: (id) => keep(enterInBook(save, 'practised', id)), onClose: leave }))
  }

  // --- Watching ---

  const upFrom = (journey: JourneyId, inMap: boolean): void => (inMap ? back.at(2, () => map(journey)) : back.at(1, home))
  let watcher: PilgrimId | null = null                               // who is seen in the film, when chosen there

  /** Plays the film, from the beginning or from a step. `at` is in seconds. */
  function watch(journey: JourneyId, stepId?: string, at?: number, inMap = stepId !== undefined): void {
    stop()
    upFrom(journey, inMap)
    const mine = turn
    const timeline = timelineOf(FILMS[journey])
    const leave = (): void => (inMap ? map(journey) : home())
    const start = at ?? timeline.steps.find((s) => s.stepId === (journey === 'hajj' && stepId?.startsWith('U') ? 'H0' : stepId))?.start ?? 0
    let pilgrim = watcher ?? save.pilgrim ?? 'tariq'
    const chosen = () => save.settings.film ?? { speed: 'normal' as const, wait: false }
    const pace = (): number => ({ slower: SPEEDS[0], normal: SPEEDS[1], faster: SPEEDS[2] })[chosen().speed]
    let film: Watch | null = null
    let waits = false                                               // paused before the 3D view had loaded
    let covers = { top: 0, bottom: 0, right: 0, scrolls: false }
    const words = (id: string, notice: string | null): void => story(journey, id, notice, inMap)

    screen?.dispose()
    screen = null
    const player = ui.showWatch(uiHost, {
      journey, timeline, pilgrim, film: chosen(), arabicSize: save.settings.arabicSize,
      onToggle: () => { if (film) film.toggle(); else waits = !waits }, onPause: () => { if (film) film.pause(); else waits = true }, onNext: () => film?.next(), onBack: () => film?.back(),
      onSeek: (seconds) => film?.seek(seconds),
      onSettings({ arabicSize, pilgrim: as, ...changed }) {
        keep({ ...save, settings: { ...save.settings, film: { ...chosen(), ...changed }, ...(arabicSize ? { arabicSize } : {}) } })
        ui.applySettings(save)
        film?.speed(pace())
        if (as) { watcher = pilgrim = as; film?.setPilgrim(as) }
      },
      onTry: (id) => tryStep(journey, id), onText: (id) => words(id, null), onClose: leave,
      onLayout(layout) { covers = layout; film?.layout(layout) },
    })
    filming = {
      journey, stepId: () => timeline.steps[film?.player.step ?? 0]!.stepId, film: () => film,
      dispose() { film?.dispose(); player.dispose() },
    }
    void getGame().then((world) => {
      if (mine !== turn) return
      const id = timeline.steps[Math.max(0, begun(timeline.steps, (s) => s.start, start))]!.stepId
      if (!world) return words(id, `${game === null ? `This ${HERE} cannot show the 3D view` : 'The 3D view did not load'}. Here is the journey in words.`)
      film = createWatch({
        timeline, from: start, screen: player, calm: world.calm, wait: () => chosen().wait,
        stage: world.film(pilgrim, `Film of the steps of ${journey === 'umrah' ? 'Umrah' : 'Hajj'}`, FILMS[journey].shots),
        onEnd: () => ended(journey, inMap),
        onFailed(error) { console.error(error); words(filming?.stepId() ?? id, 'The 3D view stopped. Here is the rest in words.') },
      })
      film.speed(pace())
      film.layout(covers)
      if (waits) film.pause()
    })
  }

  function story(journey: JourneyId, stepId: string | null, notice: string | null, inMap = false): void {
    stop()
    upFrom(journey, inMap)
    swap(() => ui.showStory(uiHost, {
      journey, timeline: timelineOf(FILMS[journey]), stepId, notice, onTry: (id) => tryStep(journey, id),
      onWatch: game === null ? null : (id) => watch(journey, id, undefined, inMap), onClose: () => (inMap ? map(journey) : home()),
    }))
  }

  /** Watching has marked nothing as learned, so this only offers what to do next. */
  function ended(journey: JourneyId, inMap: boolean): void {
    stop()
    upFrom(journey, inMap)
    const { current, done } = save.journeys[journey]
    const other = journey === 'umrah' ? 'hajj' : 'umrah'
    swap(() => ui.showFilmEnd(uiHost, {
      journey, resume: done.length > 0 ? current : null, onWalk: () => open(journey), onOther: () => watch(other),
      onAgain: () => watch(journey, undefined, 0, inMap), onStep: (id) => begin(journey, () => intro(journey, id)), onClose: home,
    }))
  }

  /** "Try this step yourself": plays it from its beginning, whatever came before. */
  function tryStep(journey: JourneyId, stepId: string): void {
    const id = stepId === 'H0' ? 'U1' : stepId                      // the Hajj film only tells of the Umrah
    begin(journey, () => {
      keep({ ...save, last: journey })
      back.at(2, () => map(journey))
      void play(journey, id, false, { fresh: true })
    })
  }

  function intro(journey: JourneyId, stepId: string): void {
    stop()
    if (!save.pilgrim) return begin(journey)
    back.at(2, () => map(journey))
    void getGame()                                                  // starts loading while the player reads
    swap(() => ui.showIntro(uiHost, {
      journey, stepId, index: order(journey).indexOf(stepId), count: order(journey).length, pilgrim: save.pilgrim!,
      playable: stepId !== 'H0', canWalk: game !== null,
      onStart: () => { if (stepId === 'H0') finish(journey, stepId); else void play(journey, stepId, false) },
      onText: () => void play(journey, stepId, true),
      onMap: () => map(journey),
    }))
  }

  type How = { fresh?: boolean; notice?: string }                    // `notice` explains a change the player did not choose
  async function play(journey: JourneyId, stepId: string, asText: boolean, { fresh = false, notice }: How = {}): Promise<void> {
    stop()
    const mine = turn
    if (fresh) keep(markPlace(save, journey, stepId))
    found = []
    const resume = save.journeys[journey].places?.[stepId]
    screen?.dispose()
    screen = null
    const pilgrim = save.pilgrim!
    const tried = !asText && game !== null
    const world = asText ? null : await patiently(getGame())
    if (mine !== turn) return
    if (tried && !world) notice = 'The 3D view did not open'
    const where = { journey, stepId, pilgrim }
    const hud: Hud = world ? ui.createHud(uiHost, where) : ui.createTextHud(uiHost, { ...where, canWalk: game !== null })
    const known = (id: string): boolean => !!save.book?.seen.includes(id) || !!save.book?.met.includes(id)
    const ask: Stage['ask'] = (q) => ui.ask(uiHost, q)
    const inner: Stage = world ? world.stage({ pilgrim, stepId, ask, known }) : createTextStage(ask)
    const stage: Stage = {
      ...inner, loadMap: (place) => patiently(inner.loadMap(place)), enterAct: (...act) => patiently(inner.enterAct(...act)),
    }

    const controller = createController({
      stepId, pilgrim, leaveMinaOn: save.leaveMinaOn, stage, hud, ...(resume ? { resume } : {}),
      onProgress: (actId, units) => keep(markPlace(save, journey, stepId, { actId, units })),
      onError: (error) => void failed(error),
      onLeaveChoice: (leaveMinaOn) => keep({ ...save, leaveMinaOn }),
      onDone: () => finish(journey, stepId),
      extras: {
        known,
        async open(id) {
          const person = content.people[id], sight = content.places[id]
          if (person && !(await ui.showMeeting(uiHost, person, known(id)))) return
          if (sight) await ui.showSight(uiHost, sight)
          if (mine !== turn) return
          const before = save
          keep(enterInBook(save, person ? 'met' : 'seen', id))
          if (save !== before) found.push(id)
          world?.focus()
        },
      },
    })
    let menu: Screen | null = null
    const openMenu = (): void => {
      if (menu) return
      world?.pause(true)
      const close = (then?: () => void) => () => { menu?.dispose(); menu = null; world?.pause(false); then?.() }
      menu = ui.showMenu(uiHost, {
        stepId, said: hud.said(), inWords: !world, canWalk: game !== null, onClose: close(), onSettings: close(settings), onMap: close(() => map(journey)),
        onRestart: close(() => void play(journey, stepId, asText, { fresh: true })),
        onText: close(() => void play(journey, stepId, !asText)),
      })
    }
    async function failed(error: unknown): Promise<void> {
      if (playing?.controller !== controller) return                // the player has already gone elsewhere
      console.error(error)
      if (world) return play(journey, stepId, true, { notice: 'The 3D view of this place did not load' })
      const answer = await ui.ask(uiHost, {
        title: 'This part did not load', text: `${IN_APP ? 'Try again, or close the app and open it again.' : 'Check your internet connection, then try again.'} Your place is kept.`,
        choices: [{ id: 'again', label: 'Try again' }, { id: 'map', label: 'Back to the map' }],
      })
      if (playing?.controller !== controller) return
      if (answer === 'again') void play(journey, stepId, true)
      else map(journey)
    }
    // A pressed button gives the keys back to the game.
    const toGame = (): void => { if (!document.querySelector('dialog[open]')) world?.focus() }
    hud.on('act', () => { toGame(); void (world ? controller.act() : controller.doNext()) })
    hud.on('doForMe', () => void (world ? play(journey, stepId, true) : controller.doNext()))
    hud.on('group', () => { if (world) { hud.setGroup(world.toggleGroup()); toGame() } else void play(journey, stepId, false) })
    hud.on('menu', openMenu)
    hud.on('map', () => map(journey))
    hud.on('talbiyah', () => void controller.inTurn(() => hud.showDua({ dua: 'D03' }, 'full')).then(toGame))

    // Shortcuts work only while the game or one of its buttons has focus.
    const shortcut = (e: KeyboardEvent): void => {
      if (!(e.target instanceof Element && e.target.closest('canvas, .hud')) || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const run = ({ KeyM: () => map(journey), KeyG: () => hud.setGroup(world!.toggleGroup()), Escape: openMenu } as Record<string, () => void>)[e.code]
      if (run) { e.preventDefault(); run() }
    }
    if (world) addEventListener('keydown', shortcut)

    playing = { journey, stepId, controller, inWords: !world, dispose() {
      removeEventListener('keydown', shortcut)
      controller.dispose()
      menu?.dispose()
      hud.dispose()
    } }
    world?.enter(controller, hud, stepText(stepId).title)
    if (notice) {
      void controller.inTurn(() => ui.ask(uiHost, {
        title: notice, text: `You can go on with this step in words. Your place is kept.${game === null ? ` This ${HERE} cannot show it in 3D.` : ' To try 3D again, choose Walk it myself.'}`,
        choices: [{ id: 'on', label: 'Go on' }],
      }))
    }
    await controller.start()
  }

  function finish(journey: JourneyId, stepId: string): void {
    keep(markDone(save, journey, stepId, order(journey)))
    stop()
    const at = order(journey).indexOf(stepId)
    const next = order(journey)[at + 1] ?? null
    const go = (): void => (next ? intro(journey, next) : complete(journey))
    if (stepId === 'H0') return go()
    const show = (): void => {
      back.at(2, () => map(journey))
      swap(() => ui.showLearned(uiHost, {
        journey, stepId, next, onNext: go, onMap: () => map(journey), onAgain: () => intro(journey, stepId),
        onPractise: practiceFor([stepId]).length > 0 ? () => practise([stepId], show, 3) : null,
        found, onBook: () => book(stepId, show, 3),
      }))
    }
    show()
  }

  function complete(journey: JourneyId): void {
    back.at(2, () => map(journey))
    swap(() => ui.showCompletion(uiHost, { journey, onHajj: () => { keep({ ...save, last: 'hajj' }); home() }, onMap: () => map(journey), onHome: home,
      onBook: () => book(null, () => complete(journey), 3), onWatch: () => watch(journey) }))
  }

  function settings(): void {
    page = ui.showSettings(uiHost, {
      save, onClose: closePage,
      onChange: ({ pilgrim, ...changed }) => {
        keep({ ...save, ...(pilgrim ? { pilgrim } : {}), settings: { ...save.settings, ...changed } })
        ui.applySettings(save)
        game?.settingsChanged()
        if (changed.motion || changed.quality) outdated = true
      },
      onReset: (which) => {
        if (which === 'all') store.reset()
        keep(which === 'all' ? emptySave() : clearJourney(save, which, order(which), (id) => [...bookEntries(id), ...practiceFor([id])]))
        ui.applySettings(save)
        closePage()
        home()
      },
    })
  }

  if (import.meta.env.DEV) {
    const { installHooks } = await import('./dev/hooks.ts')
    installHooks({ controller: () => playing?.controller ?? null, game: () => game ?? null, play, intro, complete, watch, film: () => filming?.film() ?? null, choose: (pilgrim) => keep({ ...save, pilgrim }) })
  }
  home()
}
