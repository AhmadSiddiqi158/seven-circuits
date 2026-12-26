import type { Object3D } from 'three'

// Content: the shapes in content.json
export type Dua =
  | { id: string; title: string; status: 'checking'; statusNote: string }        // no text to show
  | { id: string; title: string; status: 'verified' | 'companion'; statusNote: string; arabic: string[];
      say: string; meaning: string; source: string; how: string | null; film: { phrases: number; sentences: number } | null; stops: string | null; note: string | null }
export type StepText = {
  id: string; title: string; place: string; do: string; child: string; duas: string[]; steps: string[]
  none: string | null; count: string | null; way: string | null; level: string | null; women: string | null
  men: string | null; schools: string | null; story: string | null; choice: string | null; note: string | null
}
/** Someone to meet, and somewhere to look closer: optional, and never needed to finish a step. */
export type Line = { who: string; says: string }
export type Meeting = {
  id: string; step: string; who: string; says: Line[]; end: Line[]
  ask: { question: string; answers: { text: string; right: boolean }[]; right: string; hint: string } | null
}
export type Sight = { id: string; step: string; title: string; text: string; source: string }
export type NoSetDua = { says: string; basis: string }
export type DuaRef = { dua: string } | { none: string }  // an ID, or a key of content.none

// Journey: how a step is played. Holds IDs, places and numbers, never religious text
export type JourneyId = 'umrah' | 'hajj'
export type PlaceId = 'miqat' | 'lodging' | 'haram' | 'masaa' | 'mina' | 'arafat' | 'muzdalifah' | 'jamarat'
export type RiteSpec =
  | { kind: 'circuits'; total: number }
  | { kind: 'legs'; total: number; from: string; to: string }       // zone names
  | { kind: 'collect'; total: number }
  | { kind: 'throws'; order: { pillar: string; count: number; duaAfter: boolean }[] }
  | { kind: 'visit'; spots: VisitSpot[] }                           // pray, stand, drink, cut hair
// One stop in a visit. `action` is the button label; `pose` is what the pilgrim does while acting.
export type VisitSpot = { zone: string; times: number; action: string; pose?: Pose; needsDua?: boolean }
export type Pose = 'stand' | 'handsRaised' | 'pray' | 'bow' | 'prostrate' | 'sit' | 'drink' | 'pickUp' | 'throw' | 'point' | 'sleep'
  | 'greet'                                                         // a hand on the chest, by the people you meet
export type Act = {
  id: string; title: string; place: PlaceId; rite: RiteSpec
  outfit: Outfit; time: 'day' | 'dusk' | 'night' | 'dawn'
  cues: { at: string; show: DuaRef }[]                              // at: 'start', 'unit', 'mark:yemeni', 'complete'
  onlyIf?: 'staying13th'
}
export type Outfit = 'everyday' | 'ihram' | 'ihramShoulder'                    // ihramShoulder: men, first tawaf
export type StepPlan = { stepId: string; acts: Act[] }

// Places. Ground positions are in metres on x and z; y is up
export type Vec2 = { x: number; z: number }
export type Collider =
  | { shape: 'circle'; x: number; z: number; r: number }
  | { shape: 'box'; x: number; z: number; halfX: number; halfZ: number; angle: number }
// `face` is what the pilgrim turns to when acting there, such as the qiblah.
export type Zone = Vec2 & { r: number; label: string; face?: Vec2 }
/** Height of the ground at a spot, for ramps. */
export type Ground = (at: Vec2) => number
export type PlaceMap = {                                            // plain data, no Three.js
  id: PlaceId; bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  spawn: Vec2 & { heading: number }; colliders: Collider[]
  zones: Record<string, Zone>
  circuit?: {
    centre: Vec2; startAngle: number; marks: Record<string, number>  // marks: radians walked since the start line
    ring: { x: number; z: number; rx: number; rz: number }           // ellipse the pilgrim walks along
  }
  /** The long side of each runs along z. Thrown pebbles land in the basin around it (src/thrown.ts). */
  pillars?: Record<string, Vec2 & { height: number; length: number }>
  spawns?: Record<string, Vec2 & { heading: number }>                // by step ID, when it starts somewhere else
  paths: Record<string, Vec2[]>                                     // key: zone it leads to. Walked by "Walk with the group"
}
export type PlaceOptions = { quality: 'low' | 'high'; reducedMotion: boolean; time: Act['time'] }
export interface Place {
  readonly map: PlaceMap; readonly root: Object3D
  update(dt: number, player: Vec2): void
  setTaken?(zone: string): void                                     // hide a pebble that was picked up
  readonly tall?: readonly Collider[]                               // what can block the camera; all colliders when missing
  heightAt?: Ground                                                 // ground height, for ramps
  dispose(): void
}
export type PlaceModule = { map: PlaceMap; create(options: PlaceOptions): Place }

// Rites: pure functions
export type RiteEvent =
  | { type: 'moved' | 'teleported'; at: Vec2 }
  | { type: 'acted'; zone: string }
  | { type: 'hit'; pillar: string }                                 // a pebble landed
  | { type: 'auto' }                                                // complete one unit
export type RiteSignal =
  | { type: 'progress'; done: number; total: number }
  | { type: 'cue' | 'hint'; id: string }
  | { type: 'complete' }
export type RiteState = {
  readonly done: number; readonly total: number; readonly complete: boolean
  readonly target?: string                                          // zone the guide marker points to
  readonly memory: unknown                                          // private to the rite
}
export interface Rite {
  start(spec: RiteSpec, map: PlaceMap, done?: number): RiteState
  update(state: RiteState, event: RiteEvent): { state: RiteState; signals: RiteSignal[] }
}

// Input: keyboard, mouse and touch all become this
export type InputFrame = {
  move: { x: number; y: number }                                    // -1 to 1, relative to the camera
  look: { x: number; y: number }; act: boolean; walkTo?: Vec2
}
export interface InputSource { read(): InputFrame; setEnabled(on: boolean): void; dispose(): void }

// HTML over the canvas. Text mode implements the same interface, so both follow one controller.
export type HudEvent = 'act' | 'doForMe' | 'group' | 'menu' | 'map' | 'talbiyah'
export interface Hud {
  setGoal(text: string | null, metres?: number): void
  setGoalArrow(radians: number | null): void                        // clockwise from up; null when the goal is in view
  setProgress(label: string, done: number, total: number): void     // total 0 hides the counter
  setDial(dial: { done: number; total: number; turn: number; marks: { label: string; turn: number }[] } | null): void  // turn: 0 to 1
  setAction(label: string | null): void                             // null hides the button
  setGroup(on: boolean): void                                       // "Walk with the group" pressed state
  setTalbiyah(on: boolean): void                                    // shows the small talbiyah button
  showDua(ref: DuaRef, mode: 'full' | 'strip'): Promise<void>       // full resolves when closed; strip at once
  hideStrip(): void
  hint(text: string): void                                          // Salma's advice, shown and announced
  say(text: string): void                                           // Salma's caption, shown and announced
  announce(text: string): void                                      // for screen readers only
  /** What can be opened besides the step itself. Text mode lists it under "Also here"; the 3D view has the action button instead. */
  setExtras(extras: readonly { id: string; label: string }[], open: (id: string) => void): void
  on(event: HudEvent, handler: () => void): () => void
  /** The guide's last hint or caption in this step, for the menu. */
  said(): string | null
  setVisible(on: boolean): void
  dispose(): void
}

// Saved progress
export type PilgrimId = 'tariq' | 'nadia' | 'sami' | 'hana'            // man, woman, boy, girl: all invented
export type JourneySave = { current: string | null; done: string[]; places?: Record<string, Spot> }
/** Where the player stopped inside a step: the act, and how much of it was done. */
export type Spot = { actId: string; units: number }
export type SaveV1 = {
  version: 1; journeys: Record<JourneyId, JourneySave>
  pilgrim: PilgrimId | null; leaveMinaOn: '12' | '13'
  last: JourneyId | null                                            // the journey opened most recently
  book?: Book                                                       // left out while empty
  settings: { motion: 'system' | 'reduced' | 'full'; quality: 'auto' | 'low' | 'high'; arabicSize: 'standard' | 'large'
    stick: 'right' | 'left'                                         // the side of the thumb stick on touch screens
    film?: { speed: 'slower' | 'normal' | 'faster'; wait: boolean } }
}
/** What the travel book holds besides finished steps, by ID: places looked at (L1), people helped (P1), duas practised (D01). */
export type Book = { seen: string[]; met: string[]; practised: string[] }
export interface SaveStore { load(): SaveV1; save(data: SaveV1): boolean; reset(): void }
