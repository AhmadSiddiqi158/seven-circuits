// Line icons, drawn here. All are decorative: the text beside them carries the meaning.
import { h, s } from './dom.ts'

const PATHS = {
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  settings: 'M4 8h9M19 8h1M4 16h1M11 16h9M16 5.5v5M8 13.5v5',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  tick: 'M5 12.5l4.5 4.5L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  people: 'M8.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3.5 2.2-5.5 5.5-5.5S14 15.500 14 19M15.500 11a2.600 2.600 0 1 0 0-5.200M16.500 13.700c2.700.3 4.500 2.200 4.500 5.300',
  hands: 'M11 20v-6.500L7.500 9.500a1.300 1.300 0 0 0-2 1.500L7 13.500M7 13.500L4.500 7.500M11 20H8.500L4 15V7.500M13 20v-6.500l3.500-4a1.300 1.300 0 0 1 2 1.500L17 13.500M17 13.500l2.500-6M13 20h2.500l4.500-5V7.500',
  hourglass: 'M6 4h12M6 20h12M7.500 4c0 4 9 5 9 8s-9 4-9 8M16.500 4c0 4-9 5-9 8s9 4 9 8',
  book: 'M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V19.500',
  say: 'M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12.500h5',
  arrow: 'M12 20V5M5.500 11.500L12 5l6.500 6.500',
  eye: 'M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  play: 'M8 5.5v13l10.500-6.500z',
  pause: 'M9 6v12M15 6v12',
  again: 'M5 12a7 7 0 1 0 2.300-5.200M7.500 3v4h4',
  previous: 'M18 6l-8 6 8 6zM6 6v12',
  following: 'M6 6l8 6-8 6zM18 6v12',
  goal: 'M12 21s6-6.200 6-11a6 6 0 1 0-12 0c0 4.800 6 11 6 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
} as const
export type IconName = keyof typeof PATHS

export const icon = (name: IconName): SVGElement =>
  s('svg', {
    class: 'icon', viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor',
    'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  }, s('path', { d: PATHS[name] }))

/** A corner button. Where the text is very large only the icon shows, and the name stays for screen readers. */
export const iconButton = (name: IconName, label: string, click: () => void): HTMLButtonElement =>
  h('button', { class: 'btn btn-small', 'aria-label': label, click }, icon(name), h('span', { class: 'btn-label' }, label))
