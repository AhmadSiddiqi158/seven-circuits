// The four pilgrims and Salma, drawn as flat, faceted figures. All are invented, ordinary people.
import type { PilgrimId } from '../types.ts'
import { s } from './dom.ts'

export type Person = PilgrimId | 'salma'
type Look = { height: number; child?: boolean; skin: string; top: string; shade: string; dress?: boolean; scarf?: [string, string]; hair?: string; beard?: boolean; legs?: string }

const LOOKS: Record<Person, Look> = {
  tariq: { height: 1, skin: '#B9805A', top: '#3F6FB5', shade: '#335C99', hair: '#2A2230', beard: true, legs: '#4A5675' },
  nadia: { height: 0.945, skin: '#C68F68', top: '#7A3B6B', shade: '#653058', dress: true, scarf: ['#BFE0EE', '#A3CADB'] },
  sami: { height: 0.75, child: true, skin: '#A87048', top: '#F0B429', shade: '#D89C18', hair: '#2A1E1C', legs: '#3B4767' },
  hana: { height: 0.73, child: true, skin: '#D3A07A', top: '#23877F', shade: '#1B716A', dress: true, scarf: ['#F7F9FA', '#D9E1E8'] },
  salma: { height: 0.955, skin: '#B07A55', top: '#1E6B52', shade: '#175642', dress: true, scarf: ['#D9C08F', '#C4A974'] },
}

const poly = (points: string, fill: string): SVGElement => s('polygon', { points, fill })
const circle = (cx: number, cy: number, r: number, fill: string): SVGElement => s('circle', { cx, cy, r, fill })

/** The head, centred on 0,0 with a radius of 20. */
function head(look: Look, back: boolean, thinking = false): SVGElement[] {
  const face = back ? [] : [
    circle(-6.5, thinking ? 0 : 1, 2, '#17213D'), circle(6.5, thinking ? 0 : 1, 2, '#17213D'),
    s('path', { d: thinking ? 'M-3 10H5' : 'M-5 8.500Q0 12.500 5 8.500', stroke: '#17213D', 'stroke-width': 1.8, 'stroke-linecap': 'round', fill: 'none' }),
  ]
  if (look.scarf) {
    const [light, dark] = look.scarf
    return [
      poly('-24,-4 -17,-19 0,-25 0,40 -20,33 -29,18', light), poly('24,-4 17,-19 0,-25 0,40 20,33 29,18', dark),
      ...(back ? [] : [s('ellipse', { cx: 0, cy: 2, rx: 14.5, ry: 16.5, fill: look.skin }), ...face]),
    ]
  }
  const hair = look.hair ?? '#222222'
  const curls = [[-16, -9], [-9, -17], [0, -20], [9, -17], [16, -9], [-19, 0], [19, 0]]
  if (back) return [circle(0, 0, 20, look.skin), ...(look.child ? [...curls.map(([x = 0, y = 0]) => circle(x, y, 7.5, hair)), circle(0, -3, 18, hair)] : [s('path', { d: 'M-20 0A20 20 0 0 1 20 0L16 13H-16z', fill: hair })])]
  return [
    circle(0, 0, 20, look.skin),
    look.child ? s('g', {}, ...curls.map(([x = 0, y = 0]) => circle(x, y, 7.5, hair))) : s('path', { d: 'M-20.500 -1A20.500 20.500 0 0 1 20.500 -1L17 -8L-13 -10z', fill: hair }),
    ...(look.beard ? [s('path', { d: 'M-20 2Q-19 22 0 23Q19 22 20 2L13 6Q0 4 -13 6z', fill: hair })] : []),
    ...(look.beard ? [face[0]!, face[1]!, s('path', { d: 'M-5 10.500Q0 13.500 5 10.500', stroke: '#E9C6AE', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' })] : face),
  ]
}

/** A standing figure with its feet at 0,0 and an adult height of about 200. */
export function figure(id: Person, back = false): SVGElement {
  const look = LOOKS[id]
  const { skin, top, shade } = look
  const arms = [
    poly('-17,-138 -25,-130 -31,-84 -22,-82 -15,-112', shade), poly('17,-138 25,-130 31,-84 22,-82 15,-112', shade),
    circle(-26, -80, 5.5, skin), circle(26, -80, 5.5, skin),
  ]
  const body = look.dress
    ? [poly('-10,-6 -4,-6 -4,0 -14,0', '#3A3042'), poly('10,-6 4,-6 4,0 14,0', '#3A3042'), ...arms,
        poly('-17,-140 0,-143 0,-5 -29,-5', top), poly('17,-140 0,-143 0,-5 29,-5', shade)]
    : [poly('-15,-80 -1,-80 -3,-6 -14,-6', look.legs!), poly('15,-80 1,-80 3,-6 14,-6', '#3B4767'),
        poly('-15,-6 -3,-6 -3,0 -18,0', '#2A2230'), poly('15,-6 3,-6 3,0 18,0', '#2A2230'), ...arms,
        poly('-18,-140 0,-143 0,-72 -18,-72', top), poly('18,-140 0,-143 0,-72 18,-72', shade)]
  const big = look.child ? 1.22 : 1
  return s('g', { transform: `scale(${look.height})` },
    ...body, poly('-6,-150 6,-150 6,-138 -6,-138', skin),
    s('g', { transform: `translate(0 ${look.child ? -164 : -163}) scale(${big})` }, ...head(look, back)))
}

/** Salma's face beside a caption: calm when she tells, thinking when she gives a hint. */
export const salmaFace = (thinking: boolean): SVGElement =>
  s('svg', { class: 'salma', viewBox: '-30 -30 60 60', 'aria-hidden': 'true', focusable: 'false' },
    poly('-30,30 -22,22 0,18 22,22 30,30', LOOKS.salma.top), s('g', {}, ...head(LOOKS.salma, false, thinking)))
