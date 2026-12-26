import './touch.css'
import type { Vec2 } from '../../types.ts'
import { textZoom } from '../../platform.ts'
import { LOOK_SPEED, type PickGround, type PointerPart } from './pointer.ts'

// Distances a thumb travels, in pixels at the usual text size.
const REACH = 52        // pixels from the middle of the stick to full speed
const REST = 0.14       // part of the stick's reach that does nothing
const TAP = { ms: 260, px: 10 }
const DOUBLE = { ms: 320, px: 40 }

type Finger = { id: number; startX: number; startY: number; x: number; y: number; at: number; moved: boolean }

/** Touch: a thumb stick wherever its half of the screen is touched (the right one, or the left by choice), drag on the other half to look, a quick tap to walk there. */
export function createTouch(
  surface: HTMLElement, host: HTMLElement, pick: PickGround, onDoubleTap: () => void, side: () => 'left' | 'right',
): PointerPart & { move(): { x: number; y: number } } {
  const stick = document.createElement('div')
  stick.className = 'touch-stick'
  stick.setAttribute('aria-hidden', 'true')
  const knob = document.createElement('div')
  knob.className = 'touch-stick-knob'
  stick.append(knob)
  host.append(stick)
  surface.classList.add('game-surface')

  let thumb: Finger | null = null, eye: Finger | null = null
  let look = { x: 0, y: 0 }
  let goal: Vec2 | undefined
  let lastTap = { at: -Infinity, x: 0, y: 0 }

  const draw = (): void => {
    const active = thumb?.moved ?? false
    stick.classList.toggle('is-active', active)
    if (!thumb || !active) {
      stick.style.removeProperty('left')
      stick.style.removeProperty('top')
      knob.style.removeProperty('transform')
      return
    }
    const box = host.getBoundingClientRect()
    const dx = thumb.x - thumb.startX, dy = thumb.y - thumb.startY
    const trim = Math.min(1, REACH / textZoom() / Math.max(1, Math.hypot(dx, dy)))
    stick.style.setProperty('left', `${thumb.startX - box.left}px`)
    stick.style.setProperty('top', `${thumb.startY - box.top}px`)
    knob.style.setProperty('transform', `translate(${dx * trim}px, ${dy * trim}px)`)
  }
  const find = (e: PointerEvent): Finger | null => (e.pointerId === thumb?.id ? thumb : e.pointerId === eye?.id ? eye : null)

  const down = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return
    const box = surface.getBoundingClientRect()
    const finger: Finger = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false }
    const half = e.clientX - box.left < box.width / 2 ? 'left' : 'right'
    if (half === side()) {
      if (thumb) return
      thumb = finger
    } else {
      if (eye) return
      eye = finger
    }
    surface.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent): void => {
    const finger = find(e)
    if (!finger) return
    finger.moved ||= Math.hypot(e.clientX - finger.startX, e.clientY - finger.startY) > TAP.px / textZoom()
    if (finger === eye && finger.moved) {
      const speed = LOOK_SPEED * textZoom()
      look = { x: look.x + (e.clientX - finger.x) * speed * 1.2, y: look.y + (e.clientY - finger.y) * speed }
    }
    finger.x = e.clientX
    finger.y = e.clientY
    if (finger === thumb) draw()
  }
  const up = (e: PointerEvent): void => {
    const finger = find(e)
    if (!finger) return
    if (finger === thumb) thumb = null
    else eye = null
    draw()
    if (e.type !== 'pointerup' || finger.moved || e.timeStamp - finger.at > TAP.ms) return
    const double = e.timeStamp - lastTap.at < DOUBLE.ms && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < DOUBLE.px / textZoom()
    lastTap = { at: double ? -Infinity : e.timeStamp, x: e.clientX, y: e.clientY }
    if (double) {
      goal = undefined
      onDoubleTap()
    } else goal = pick(e.clientX, e.clientY) ?? undefined
  }
  const clear = (): void => {
    thumb = eye = null
    look = { x: 0, y: 0 }
    goal = undefined
    draw()
  }
  const prevent = (e: Event): void => e.preventDefault()
  const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, contextmenu: prevent } as const
  for (const [name, handler] of Object.entries(events)) surface.addEventListener(name, handler as EventListener)
  // Safari can still zoom with a pinch, which it reports with its own event.
  surface.addEventListener('gesturestart', prevent)

  return {
    move() {
      if (!thumb?.moved) return { x: 0, y: 0 }
      const reach = REACH / textZoom()
      const dx = (thumb.x - thumb.startX) / reach, dy = (thumb.y - thumb.startY) / reach
      const size = Math.hypot(dx, dy)
      if (size < REST) return { x: 0, y: 0 }
      const strength = Math.min(1, (size - REST) / (1 - REST)) / size
      return { x: dx * strength, y: -dy * strength }
    },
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
      surface.removeEventListener('gesturestart', prevent)
      surface.classList.remove('game-surface')
      stick.remove()
    },
  }
}
