const MOVES: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}
const TURNS: Record<string, number> = { KeyQ: 1, KeyE: -1 }
const TURN_SPEED = 1.9 // radians a second
const ACTS = new Set(['Space', 'Enter', 'NumpadEnter'])

const dialogOpen = (): boolean => document.querySelector('dialog[open], [aria-modal="true"]') !== null
const inside = (target: EventTarget | null, selector: string): boolean => target instanceof Element && target.closest(selector) !== null

export interface Keyboard {
  move(): { x: number; y: number }
  /** Radians turned with Q and E since the last read. */
  look(): number
  act(): boolean
  clear(): void
  dispose(): void
}

/** Keys count only while focus is in the game (`host`), on its buttons (`.hud`) or nowhere, never in a dialog, a field or the rest of the page. */
export function createKeyboard(host: HTMLElement, onRecentre: () => void): Keyboard {
  const held = new Set<string>()
  let acted = false, lastLook = performance.now()
  const clear = (): void => {
    held.clear()
    acted = false
  }
  const down = (e: KeyboardEvent): void => {
    const target = e.target as Node | null
    if (e.ctrlKey || e.metaKey || e.altKey || dialogOpen()) return
    if (target !== document.body && !host.contains(target) && !inside(target, '.hud')) return
    if (inside(target, 'input, textarea, select, summary, [contenteditable], [role="radio"], [role="slider"]')) return
    if (e.code in MOVES || e.code in TURNS) held.add(e.code)
    else if (e.code === 'KeyC') { if (!e.repeat) onRecentre() }
    else if (ACTS.has(e.code) && !inside(target, 'button, a[href], [role="button"], [role="link"]')) acted ||= !e.repeat
    else return
    e.preventDefault() // stops the page scrolling
  }
  const up = (e: KeyboardEvent): void => {
    held.delete(e.code)
    // macOS sends no keyup for a key released while Command is down.
    if (e.key === 'Meta') held.clear()
  }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  return {
    move() {
      if (held.size && dialogOpen()) held.clear()
      let x = 0, y = 0
      for (const code of held) {
        x += MOVES[code]?.[0] ?? 0
        y += MOVES[code]?.[1] ?? 0
      }
      return { x: Math.sign(x), y: Math.sign(y) }
    },
    look() {
      const now = performance.now(), dt = Math.min(0.05, (now - lastLook) / 1000)
      lastLook = now
      let turn = 0
      for (const code of held) turn += TURNS[code] ?? 0
      return turn * TURN_SPEED * dt
    },
    act() {
      const was = acted
      acted = false
      return was
    },
    clear,
    dispose() {
      clear()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    },
  }
}
