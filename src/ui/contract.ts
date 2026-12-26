// What the app expects from the interface. Each function fills `host` and returns a way to remove itself.
import type { Cut, Timeline } from '../film/film.ts'
import type { Hud, JourneyId, Meeting, PilgrimId, SaveV1, Sight } from '../types.ts'

export interface Screen { dispose(): void }
export type StartProps = {
  save: SaveV1; notice: 'blocked' | 'unreadable' | 'newer' | null
  resume: { journey: JourneyId; stepId: string } | null
  umrahDone: boolean
  onContinue(): void
  onChoose(journey: JourneyId, from: 'go on' | 'H1' | 'U1'): void   // H1 and U1: begin Hajj there, only offered when umrahDone
  onWatch(journey: JourneyId): void
  onBook: (() => void) | null                                       // null until a step is done
  onSettings(): void; onAbout(): void
}
export type PilgrimProps = { current: PilgrimId | null; onBegin(id: PilgrimId): void; onBack(): void }
export type MapProps = {
  journey: JourneyId; order: readonly string[]; save: SaveV1; current: string | null
  onPlay(stepId: string): void; onWatch(stepId: string): void; onBook(): void; onHome(): void; onSettings(): void
}
export type IntroProps = {
  journey: JourneyId; stepId: string; index: number; count: number; pilgrim: PilgrimId
  playable: boolean                                                 // false for H0, which is only an explanation
  canWalk: boolean                                                  // false when 3D is unavailable
  onStart(): void; onText(): void; onMap(): void
}
export type LearnedProps = {
  journey: JourneyId; stepId: string; next: string | null; onNext(): void; onMap(): void; onAgain(): void
  onPractise: (() => void) | null                                   // null when the step has no dua to practise
  found: readonly string[]                                          // IDs of people and places new in the travel book
  onBook(): void
}
export type CompletionProps = { journey: JourneyId; onHajj(): void; onMap(): void; onHome(): void; onBook(): void; onWatch(): void }
export type SettingsProps = {
  save: SaveV1
  onChange(change: Partial<SaveV1['settings']> & { pilgrim?: PilgrimId }): void
  onReset(journey: JourneyId | 'all'): void; onClose(): void
}
export type MenuProps = { stepId: string; said: string | null /* the guide's last words */; inWords: boolean; canWalk: boolean; onSettings(): void; onRestart(): void; onText(): void; onMap(): void; onClose(): void }
export type Choice = { id: string; label: string; detail?: string }

export interface Interface {
  showStart(host: HTMLElement, props: StartProps): Screen
  showPilgrims(host: HTMLElement, props: PilgrimProps): Screen
  showMap(host: HTMLElement, props: MapProps): Screen
  showIntro(host: HTMLElement, props: IntroProps): Screen
  showLearned(host: HTMLElement, props: LearnedProps): Screen
  showCompletion(host: HTMLElement, props: CompletionProps): Screen
  showSettings(host: HTMLElement, props: SettingsProps): Screen     // dialogs from here on
  showMenu(host: HTMLElement, props: MenuProps): Screen
  showAbout(host: HTMLElement, onClose: () => void): Screen
  ask(host: HTMLElement, question: { title: string; text?: string; choices: Choice[] }): Promise<string>
  showWatch(host: HTMLElement, props: WatchProps): WatchScreen
  showStory(host: HTMLElement, props: StoryProps): Screen
  showFilmEnd(host: HTMLElement, props: FilmEndProps): Screen
  /** Resolves true when the talk was finished, false after "Not now". `again`: they only say their last words. */
  showMeeting(host: HTMLElement, meeting: Meeting, again: boolean): Promise<boolean>
  showSight(host: HTMLElement, sight: Sight): Promise<void>
  showBook(host: HTMLElement, props: BookProps): Screen
  showPractice(host: HTMLElement, props: PracticeProps): Screen
  createHud(host: HTMLElement, step: { journey: JourneyId; stepId: string; pilgrim: PilgrimId }): Hud
  createTextHud(host: HTMLElement, step: { journey: JourneyId; stepId: string; pilgrim: PilgrimId; canWalk: boolean }): Hud
  applySettings(save: SaveV1): void                                 // classes on <html> for Arabic size and reduced motion
}

/** The words and controls of a film. The picture, when there is one, is the canvas behind it. */
export interface WatchScreen extends Screen {
  /** A new shot: write its step, caption and dua (cut.words). */
  shot(cut: Cut): void
  time(now: {
    seconds: number; playing: boolean; speed: number; ended: boolean
    /** Stopped at the end of a dua until the viewer chooses "Go on". */
    held: boolean
    step: number                                                    // index in timeline.steps
    count: { label: string; done: number; total: number } | null    // or the shot's own `note`
  }): void
  /** Covers the picture while the place changes, with a short fade. Covered from the start, by the step's still picture. */
  cover(on: boolean): void
  /** The place is taking longer than usual. */
  waiting(on: boolean): void
}
export type FilmSettings = NonNullable<SaveV1['settings']['film']>
export type WatchProps = {
  journey: JourneyId; timeline: Timeline
  pilgrim: PilgrimId; film: FilmSettings; arabicSize: SaveV1['settings']['arabicSize']
  onToggle(): void; onNext(): void; onBack(): void
  /** Seconds from the start of the film. */
  onSeek(seconds: number): void
  onPause(): void                                                   // when the options open
  onSettings(change: Partial<FilmSettings> & { arabicSize?: 'standard' | 'large'; pilgrim?: PilgrimId }): void
  onTry(stepId: string): void                                       // "Try this step yourself"
  onText(stepId: string): void                                      // "Read it as text"
  onClose(): void
  /** What the title and the words cover, in pixels, whenever it changes; and whether the dua is longer than its panel. */
  onLayout(layout: { top: number; bottom: number; right: number; scrolls: boolean }): void
}
/** The film told in words, on one page. */
export type StoryProps = {
  journey: JourneyId; timeline: Timeline; stepId: string | null     // opens at this step
  notice: string | null                                             // why the reader is here, when they did not choose it
  onTry(stepId: string): void
  onWatch: ((stepId: string) => void) | null                        // null when there is no 3D
  onClose(): void
}
export type FilmEndProps = {
  journey: JourneyId
  resume: string | null                                             // the step to continue with, when the journey is already open
  onWalk(): void; onOther(): void; onAgain(): void
  onStep(stepId: string): void                                      // a line of "Not shown in the film"
  onClose(): void
}
/** One page for each step, filled when the step is learned in either journey. */
export type BookProps = {
  steps: readonly string[]; save: SaveV1
  stepId: string | null                                             // opens at this page, or at the newest one
  onPractise(stepId: string): void
  onStart(): void                                                   // from an empty book
  onClose(): void
}
export type PracticeProps = {
  duas: readonly string[]                                           // from practiceFor(); empty when there is nothing yet
  onDone(duaId: string): void                                       // every exercise of this dua was finished
  onClose(): void
}
