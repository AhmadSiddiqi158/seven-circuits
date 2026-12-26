import type { Vec2 } from '../../types.ts'

export const LOOK_SPEED = 0.0055    // radians for each pixel dragged
const DRAG_FROM = 5                 // pixels: less than this is a click

export interface PointerPart {
  /** Radians dragged since the last read. */
  look(): { x: number; y: number }
  /** Ground point clicked since the last read. */
  walkTo(): Vec2 | undefined
  clear(): void
  dispose(): void
}
export type PickGround = (clientX: number, clientY: number) => Vec2 | null

/** Mouse and pen: drag to look around, click the ground to walk there, wheel to move the camera in and out. */
export function createPointer(surface: HTMLElement, pick: PickGround, onZoom: (steps: number) => void): PointerPart {
  let id: number | null = null
  let startX = 0, startY = 0, lastX = 0, lastY = 0, dragging = false
  let look = { x: 0, y: 0 }
  let goal: Vec2 | undefined

  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || id !== null || e.button > 0) return
    id = e.pointerId
    startX = lastX = e.clientX
    startY = lastY = e.clientY
    dragging = false
    surface.setPointerCapture(id)
  }
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== id) return
    dragging ||= Math.hypot(e.clientX - startX, e.clientY - startY) > DRAG_FROM
    if (dragging) look = { x: look.x + (e.clientX - lastX) * LOOK_SPEED, y: look.y + (e.clientY - lastY) * LOOK_SPEED }
    lastX = e.clientX
    lastY = e.clientY
  }
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== id) return
    id = null
    if (e.type === 'pointerup' && !dragging) goal = pick(e.clientX, e.clientY) ?? undefined
  }
  const wheel = (e: WheelEvent): void => {
    e.preventDefault()
    // Trackpads send many small steps and mice send a few of about 100.
    onZoom(Math.max(-1, Math.min(1, e.deltaY / 100)))
  }
  const clear = (): void => {
    id = null
    look = { x: 0, y: 0 }
    goal = undefined
  }
  const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up } as const
  for (const [name, handler] of Object.entries(events)) surface.addEventListener(name, handler as EventListener)
  surface.addEventListener('wheel', wheel, { passive: false })
  return {
    look() {
      const was = look
      look = { x: 0, y: 0 }
      return was
    },
    walkTo() {
      const was = goal
      goal = undefined
      return was
    },
    clear,
    dispose() {
      clear()
      for (const [name, handler] of Object.entries(events)) surface.removeEventListener(name, handler as EventListener)
      surface.removeEventListener('wheel', wheel)
    },
  }
}
