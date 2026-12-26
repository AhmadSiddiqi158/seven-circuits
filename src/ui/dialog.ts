// Modal dialogs. The native element makes the page behind inert and keeps focus inside.
import { h, uid, type Child } from './dom.ts'

export type Modal = { el: HTMLDialogElement; dispose(): void }
type Options = {
  className?: string
  title: HTMLElement                    // names the dialog; usually takes the focus
  focus?: HTMLElement
  onEscape(): void
}

const usable = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el !== document.body && el.isConnected && el.getClientRects().length > 0 && !el.matches(':disabled')

/** Back to where the player was, or to the 3D view if that button has gone. */
export function returnFocus(to: Element | null): void {
  const target = usable(to) ? to : document.querySelector<HTMLElement>('canvas[tabindex]')
  target?.focus({ preventScroll: true })
}

/** Chrome may send one Escape to every open dialog, or close them all. Only the first to hear it, the top one, answers. */
let answeredAt = -Infinity
const alreadyAnswered = (): boolean => performance.now() - answeredAt < 100

export function openModal(host: HTMLElement, options: Options, ...children: Child[]): Modal {
  const before = document.activeElement
  options.title.id ||= uid('title')
  if (!options.title.hasAttribute('tabindex')) options.title.tabIndex = -1
  const el = h('dialog', { class: `modal ${options.className ?? ''}`.trim(), 'aria-labelledby': options.title.id }, ...children)
  let open = true

  const answer = (): void => {
    if (alreadyAnswered()) return
    answeredAt = performance.now()
    options.onEscape()
  }
  el.addEventListener('cancel', (event) => { event.preventDefault(); answer() })
  // Some browsers close on a second Escape whatever the page says. A dialog that should stay opens again.
  el.addEventListener('close', () => {
    if (open) answer()
    if (!open) return
    const focused = document.activeElement
    el.showModal()
    if (focused instanceof HTMLElement && el.contains(focused)) focused.focus({ preventScroll: true })
  })
  el.addEventListener('keydown', (event) => {
    // The 3D view must not see these keys, and a key still held from walking must not press a button.
    event.stopPropagation()
    if (event.key === 'Escape') answeredAt = -Infinity
    if (event.repeat && (event.key === ' ' || event.key === 'Enter')) event.preventDefault()
  })
  host.append(el)
  el.showModal()
  ;(options.focus ?? options.title).focus({ preventScroll: true })

  return {
    el,
    dispose() {
      if (!open) return
      open = false
      el.close()
      el.remove()
      returnFocus(before)
    },
  }
}

export const dialogTitle = (text: string): HTMLHeadingElement => h('h2', { tabindex: -1 }, text)
