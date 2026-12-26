// Small helpers to build elements without innerHTML.
export type Child = Node | string | null | undefined | false
type Props = Record<string, string | number | boolean | null | undefined | ((event: Event) => void)>

const SVG = 'http://www.w3.org/2000/svg'
const SALAM = 'ﷺ'

/** Text nodes, with the Arabic salutation marked as Arabic. */
function textNodes(text: string): Node[] {
  return text.split(SALAM).flatMap((part, i) => {
    const nodes: Node[] = []
    if (i > 0) {
      const mark = document.createElement('bdi')
      mark.lang = 'ar'
      mark.className = 'salam'
      mark.textContent = SALAM
      nodes.push(mark)
    }
    if (part) nodes.push(document.createTextNode(part))
    return nodes
  })
}

export function fill(el: Element, ...children: Child[]): void {
  el.replaceChildren(...children.flatMap((c) => (typeof c === 'string' ? textNodes(c) : c ? [c] : [])))
}

function setProps(el: Element, props: Props): void {
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') el.addEventListener(name, value)
    else if (value === true) el.setAttribute(name, '')
    else if (value !== false && value !== null && value !== undefined) el.setAttribute(name, String(value))
  }
}

/** h('button', { class: 'btn', click: go }, 'Start'). A function value is an event listener. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (tag === 'button') el.setAttribute('type', 'button')
  setProps(el, props)
  fill(el, ...children)
  return el
}

export function s(tag: string, attrs: Record<string, string | number> = {}, ...children: Node[]): SVGElement {
  const el = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value))
  el.append(...children)
  return el
}

let ids = 0
export const uid = (prefix: string): string => `${prefix}-${++ids}`

export const button = (label: Child | Child[], click: () => void, kind = ''): HTMLButtonElement =>
  h('button', { class: `btn ${kind}`.trim(), click }, ...(Array.isArray(label) ? label : [label]))

/** A full page over the 3D view. Focus goes to its heading, so a screen reader starts there. */
export function mount(host: HTMLElement, el: HTMLElement): { dispose(): void } {
  host.append(el)
  el.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  return { dispose: () => el.remove() }
}
export const title = (text: string): HTMLHeadingElement => h('h1', { tabindex: -1 }, text)
