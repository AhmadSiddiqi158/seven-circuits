import type { InputSource } from '../../types.ts'
import { createKeyboard } from './keyboard.ts'
import { createPointer, type PickGround } from './pointer.ts'
import { createTouch } from './touch.ts'

export type InputOptions = {
  surface: HTMLElement      // the canvas
  host: HTMLElement         // positioned element around it, which also holds the game's buttons
  pickGround: PickGround
  onRecentre?(): void       // C, or a double tap. Also cancel tap-to-walk here: the first tap has set it
  onZoom?(steps: number): void
  stickSide?(): 'left' | 'right'                                    // asked at every touch; right when left out
}

/** Keyboard, mouse and touch as one frame of input. `look` is in radians since the last read, so read once per step. */
export function createInput({ surface, host, pickGround, onRecentre, onZoom, stickSide = () => 'right' }: InputOptions): InputSource {
  let enabled = true
  const recentre = (): void => { if (enabled) onRecentre?.() }
  const keyboard = createKeyboard(host, recentre)
  const pointer = createPointer(surface, pickGround, (steps) => { if (enabled) onZoom?.(steps) })
  const touch = createTouch(surface, host, pickGround, recentre, stickSide)
  const parts = [keyboard, pointer, touch]
  const clear = (): void => parts.forEach((p) => p.clear())
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)

  return {
    read() {
      if (!enabled) return { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, act: false }
      const keys = keyboard.move(), mouse = pointer.look(), finger = touch.look()
      const goal = pointer.walkTo() ?? touch.walkTo()
      return {
        move: keys.x || keys.y ? keys : touch.move(),
        look: { x: mouse.x + finger.x - keyboard.look(), y: mouse.y + finger.y },
        act: keyboard.act(),
        ...(goal && { walkTo: goal }),
      }
    },
    setEnabled(on) {
      enabled = on
      clear()
    },
    dispose() {
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', clear)
      parts.forEach((p) => p.dispose())
    },
  }
}
