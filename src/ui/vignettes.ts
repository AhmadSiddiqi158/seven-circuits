// A small picture of each place for the step pages. Simple shapes only, and each place keeps its own hour.
import { s } from './dom.ts'

const p = (d: string, fill: string): SVGElement => s('path', { d, fill })
const box = (x: number, y: number, w: number, h: number, fill: string): SVGElement => s('rect', { x, y, width: w, height: h, fill })
const STONE = '#C3CAD3'
const DARK_STONE = '#A9B2BE'
const MARBLE = '#DCE5EA'
const SAND = '#CBB899'
const TENT = '#F7F9FA'

type Hour = 'day' | 'dusk' | 'night'
const SKY: Record<Hour, [string, string, string]> = {
  day: ['#BFE0EE', '#D0E9F2', '#E3F2F6'], dusk: ['#5B5A86', '#A8708A', '#E9A779'], night: ['#0E1730', '#152143', '#1E2D57'],
}
const sky = (hour: Hour, horizon = 330): SVGElement[] => {
  const [a, b, c] = SKY[hour]
  return [box(0, 0, 800, 500, a), p(`M0 ${horizon - 170}L280 ${horizon - 190}L560 ${horizon - 165}L800 ${horizon - 186}V500H0z`, b),
    p(`M0 ${horizon - 72}L320 ${horizon - 90}L620 ${horizon - 68}L800 ${horizon - 84}V500H0z`, c)]
}
const hills = (light: string, dark: string, y = 332): SVGElement[] => [
  p(`M0 ${y}V${y - 70}L110 ${y - 118}L230 ${y - 50}L330 ${y - 84}L440 ${y}z`, light), p(`M360 ${y}L520 ${y - 62}L640 ${y - 128}L800 ${y - 58}V${y}z`, light),
  p(`M110 ${y - 118}L230 ${y - 50}L200 ${y}H90z`, dark), p(`M640 ${y - 128}L800 ${y - 58}V${y}H690z`, dark)]
const arch = (x: number, w: number, base: number, spring: number, fill: string): SVGElement =>
  p(`M${x} ${base}V${spring}Q${x} ${spring - w * 0.55} ${x + w / 2} ${spring - w * 0.8}Q${x + w} ${spring - w * 0.55} ${x + w} ${spring}V${base}z`, fill)
const each = (n: number, make: (i: number) => SVGElement[]): SVGElement[] => Array.from({ length: n }, (_, i) => make(i)).flat()

function mosque(hour: Hour): SVGElement[] {
  const dim = hour === 'night'
  const wall = dim ? '#5D6A8C' : hour === 'dusk' ? '#C9B4BC' : STONE
  const hole = dim ? '#F2CF7E' : hour === 'dusk' ? '#8A6C86' : '#8E9AAA'
  const floor = dim ? '#8593B5' : hour === 'dusk' ? '#DCCBD0' : MARBLE
  const minaret = (x: number): SVGElement => p(`M${x - 11} 340V96h22V340zM${x - 16} 96h32v-10h-32zM${x - 8} 86V50h16v36zM${x - 8} 50L${x} 22l8 28z`, dim ? '#6C7A9E' : hour === 'dusk' ? '#D6C3C8' : '#D3D9E0')
  return [...sky(hour), minaret(92), minaret(214), minaret(600), minaret(716), box(0, 196, 800, 150, wall), box(0, 186, 800, 12, dim ? '#7482A6' : '#DDE3E9'),
    ...each(14, (i) => [arch(12 + i * 57, 34, 258, 228, hole), arch(10 + i * 57, 39, 346, 300, hole)]),
    box(0, 340, 800, 160, floor), p('M0 420L400 352L800 420V500H0z', dim ? '#7785A8' : hour === 'dusk' ? '#CFBCC3' : '#CFDAE1'),
    // The House: a plain dark form with a plain gold band and door.
    p('M262 416V166L418 150V432z', '#1C1C22'), p('M418 432V150L524 164V414z', '#2A2A33'),
    p('M262 226V204L418 190V214z', '#C9A227'), p('M418 214V190L524 202V224z', '#A98619'),
    p('M446 384V300L478 303V382z', '#C9A227'), p('M256 422V412L418 426L530 410V420L418 438z', dim ? '#A4B0CC' : '#EEF2F5'),
    // The low curved wall.
    p('M150 420V398Q176 366 262 366V384Q190 388 172 424z', dim ? '#A4B0CC' : '#EEF2F5'), p('M150 398Q176 366 262 366V372Q186 374 162 404z', dim ? '#BFC9DF' : '#FFFFFF')]
}

const scenes = {
  miqat: () => [...sky('day'), ...hills('#C9A98A', '#B4926F'), box(0, 330, 800, 170, SAND), p('M330 500L386 332H414L520 500z', '#8D93A3'),
    p('M421 500L399 332H402L436 500z', '#F1F5FA'), box(278, 226, 12, 168, DARK_STONE), box(514, 226, 12, 168, DARK_STONE), box(270, 206, 264, 42, '#1E6B52'),
    s('text', { x: 402, y: 235, 'text-anchor': 'middle', fill: '#FFFFFF', class: 'sc-sign' }, document.createTextNode('Miqat')),
    ...[96, 196, 640, 728].flatMap((x, i) => [p(`M${x - 5} 396L${x} 262h8l5 134z`, '#8A6242'), p(`M${x + 4} 266L${x - 48} ${258 + i}L${x - 8} 240L${x - 26} 214L${x + 4} 236L${x + 32} 212L${x + 16} 240L${x + 56} 260z`, i % 2 ? '#2F7D5B' : '#1E6B52')]),
    box(568, 350, 176, 80, '#FFFFFF'), box(568, 396, 176, 12, '#1E6B52'), ...each(4, (i) => [box(582 + i * 40, 362, 28, 24, '#5E7391')]), s('circle', { cx: 606, cy: 432, r: 14, fill: '#2A2230' }), s('circle', { cx: 708, cy: 432, r: 14, fill: '#2A2230' })],
  haram: () => mosque('day'), haramDusk: () => mosque('dusk'), haramNight: () => mosque('night'),
  masaa: () => [box(0, 0, 800, 500, '#EDF3F6'), p('M0 0L300 110V340L0 500z', STONE), p('M800 0L500 110V340L800 500z', DARK_STONE), box(300, 110, 200, 230, '#E3F2F6'),
    p('M0 500L300 340H500L800 500z', MARBLE), p('M250 500L370 340H430L550 500z', '#CFDAE1'),
    ...[[20, 92, 400], [138, 66, 372], [224, 50, 352]].flatMap(([x = 0, w = 0, b = 0]) => [arch(x, w, b, b - w * 1.7, '#E3F2F6'), arch(800 - x - w, w, b, b - w * 1.7, '#D0E0E8')]),
    p('M310 340L340 276L386 252L436 262L474 300L490 340z', '#8A7563'), p('M386 252L436 262L474 300L490 340H410z', '#75614F'),
    p('M0 88L300 160V168L0 104z', '#2FA36B'), p('M800 88L500 160V168L800 104z', '#2FA36B')],
  hair: () => [box(0, 0, 800, 500, '#DDE3E9'), box(0, 372, 800, 128, SAND), p('M0 372H800V384H0z', DARK_STONE),
    ...each(3, (i) => { const x = 110 + i * 220; return [box(x, 96, 140, 176, '#8E9AAA'), box(x + 8, 104, 124, 160, '#EAF1F4'), p(`M${x + 8} 264L${x + 92} 104H${x + 132}L${x + 48} 264z`, '#F7FBFC'), box(x - 6, 284, 152, 12, '#8A6242'),
      box(x + 34, 304, 72, 66, '#A3173A'), box(x + 24, 366, 92, 22, '#7F1230'), box(x + 64, 388, 12, 36, '#4A5675'), box(x + 40, 422, 60, 8, '#4A5675')] })],
  mina: () => [...sky('day'), ...hills('#B79A7E', '#A48567'), box(0, 330, 800, 170, SAND),
    ...[[0, 336, 0.6, 9], [1, 378, 0.85, 7], [2, 448, 1.25, 5]].flatMap(([, y = 0, k = 1, n = 0], r) => each(n, (i) => {
      const w = 92 * k; const x = (r % 2 ? 6 : -18) + i * w * 1.12
      return [box(x, y - 44 * k, w * 0.5, 44 * k, TENT), box(x + w * 0.5, y - 44 * k, w * 0.5, 44 * k, '#DDE4EA'), p(`M${x - 4 * k} ${y - 44 * k}L${x + w / 2} ${y - 80 * k}V${y - 44 * k}z`, '#FFFFFF'), p(`M${x + w / 2} ${y - 80 * k}L${x + w + 4 * k} ${y - 44 * k}H${x + w / 2}z`, '#CBD5DE'),
        p(`M${x + w * 0.36} ${y}V${y - 28 * k}L${x + w / 2} ${y - 36 * k}L${x + w * 0.64} ${y - 28 * k}V${y}z`, '#8E9AAA')]
    })), box(338, 240, 5, 116, '#6B4A35'), p('M343 240L398 256L343 274z', '#2FA36B')],
  arafat: () => [...sky('day'), s('circle', { cx: 640, cy: 92, r: 44, fill: '#FFF0C2' }), box(0, 340, 800, 160, '#D9C9AC'), p('M0 408L360 344L800 392V500H0z', SAND),
    p('M196 366L250 286L300 262L340 196L400 172L462 200L500 252L560 284L624 366z', '#8A7563'), p('M400 172L462 200L500 252L560 284L624 366H470L430 268z', '#75614F'), p('M300 262L340 196L372 254L340 316z', '#9A8673'),
    box(391, 104, 18, 72, '#FFFFFF'), box(400, 104, 9, 72, '#DDE3E9'),
    ...[[60, 414], [640, 424]].flatMap(([x = 0, y = 0]) => [p(`M${x} ${y - 44}L${x + 60} ${y - 74}L${x + 120} ${y - 44}z`, TENT), p(`M${x + 60} ${y - 74}L${x + 120} ${y - 44}H${x + 60}z`, '#DDE4EA'), box(x + 6, y - 44, 5, 52, '#8A6242'), box(x + 109, y - 44, 5, 52, '#8A6242')])],
  muzdalifah: () => [...sky('night'), ...each(46, (i) => [s('circle', { cx: (i * 173) % 800, cy: 12 + ((i * 97) % 230), r: i % 5 === 0 ? 2.6 : 1.5, fill: '#F1F5FA' })]), ...hills('#1B2747', '#16203B', 344), box(0, 340, 800, 160, '#2A3350'), p('M0 430L420 356L800 420V500H0z', '#323D5F'),
    ...[90, 400, 700].flatMap((x) => [box(x - 3, 236, 6, 136, '#7F90B8'), p(`M${x - 74} 392L${x - 14} 240H${x + 14}L${x + 74} 392z`, '#4A4C58'), box(x - 15, 228, 30, 14, '#F0B429')]),
    ...[[210, 410], [300, 432], [506, 414], [600, 438]].flatMap(([x = 0, y = 0], i) => [p(`M${x} ${y}h66l12 16h-66z`, i % 2 ? '#7A3B6B' : '#23877F')]),
    ...each(9, (i) => [p(`M${350 + ((i * 37) % 130)} ${452 + ((i * 23) % 34)}l6 -5l8 2l2 6l-9 3z`, '#C3CAD3')])],
  jamarat: () => [...sky('day'), box(0, 330, 800, 170, '#C9CFD7'), p('M0 500L290 330H510L800 500z', '#DDE3E9'), p('M0 60L260 130L540 130L800 60V84L540 146H260L0 84z', TENT), p('M0 130L280 176H520L800 130V146L520 188H280L0 146z', '#E3EAEF'),
    ...[[356, 88, 216, 338, 1], [250, 120, 210, 368, 2], [452, 190, 170, 420, 3]].flatMap(([x = 0, w = 0, top = 0, y = 0, bars = 0]) => [
      p(`M${x} ${y}V${top + 20}Q${x} ${top} ${x + 20} ${top}H${x + w - 20}Q${x + w} ${top} ${x + w} ${top + 20}V${y}z`, bars === 3 ? '#A9B2BE' : '#B6BEC9'), p(`M${x + w * 0.62} ${y}V${top}H${x + w - 20}Q${x + w} ${top} ${x + w} ${top + 20}V${y}z`, '#97A1AF'),
      p(`M${x - 22} ${y - 14}H${x + w + 22}L${x + w + 12} ${y + 20}H${x - 12}z`, '#EEF2F5'), p(`M${x - 22} ${y - 14}H${x + w + 22}V${y - 7}H${x - 22}z`, '#8E9AAA')])],
  desk: () => [box(0, 0, 800, 500, '#EAF1F4'), box(0, 384, 800, 116, '#C9CFD7'), box(196, 60, 408, 58, '#1E6B52'), s('text', { x: 400, y: 98, 'text-anchor': 'middle', fill: '#FFFFFF', class: 'sc-sign' }, document.createTextNode('Sacrifice appointments')),
    box(180, 290, 440, 24, '#8A6242'), box(200, 314, 400, 110, '#A97C58'), box(410, 314, 190, 110, '#96694A'),
    ...[[232, 244], [300, 244], [266, 198], [490, 244]].flatMap(([x = 0, y = 0]) => [box(x, y, 60, 46, '#F0B429'), box(x - 2, y - 6, 64, 12, '#A3173A')])],
}
type SceneName = keyof typeof scenes

const FOR_STEP: Record<string, SceneName> = {
  U1: 'miqat', U2: 'haram', U3: 'haram', U4: 'haram', U5: 'haram', U6: 'masaa', U7: 'hair', H0: 'haram', H1: 'mina', H2: 'arafat',
  H3: 'muzdalifah', H4: 'jamarat', H5: 'desk', H6: 'hair', H7: 'haramDusk', H8: 'jamarat', H9: 'haramNight',
}

export const vignette = (stepId: string): SVGElement =>
  s('svg', { class: 'vignette', viewBox: '0 0 800 500', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true', focusable: 'false' },
    ...scenes[FOR_STEP[stepId] ?? 'haram']())
