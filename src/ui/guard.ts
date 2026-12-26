// A double tap must not press what the first tap uncovered.
const DOUBLE = { ms: 350, px: 40, sameTap: 10 }

export type Press = { time: number; x: number; y: number }

/** The second half of a double tap: soon after the last press, and in the same place. */
export const isDoubleTap = (last: Press | null, now: Press): boolean => {
  if (!last) return false
  const gap = now.time - last.time
  // A label passes its click on to its field at once. That is still the same tap.
  return gap >= DOUBLE.sameTap && gap < DOUBLE.ms && Math.hypot(now.x - last.x, now.y - last.y) < DOUBLE.px
}

/**
 * One guard for every screen and dialog. Only real taps and mouse clicks count: keys, screen readers and `element.click()`
 * have no click count (`detail` is 0), and two quick presses in different places are both kept.
 */
export function guardDoubleTaps(root: Document): void {
  let last: Press | null = null
  const press = (e: MouseEvent): Press => ({ time: e.timeStamp, x: e.clientX, y: e.clientY })
  root.addEventListener('click', (e) => {
    if (e.detail === 0 || !(e.target instanceof Element) || !e.target.closest('.screen, .modal, .hud')) return
    if (isDoubleTap(last, press(e))) {
      e.preventDefault()
      e.stopImmediatePropagation()
    } else last = press(e)
  }, true)
  // When the first tap closed a page, the second lands on the 3D view, which would walk there.
  root.addEventListener('pointerdown', (e) => {
    if (e.target instanceof HTMLCanvasElement && isDoubleTap(last, press(e))) e.stopImmediatePropagation()
  }, true)
}
