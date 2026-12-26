// The opening picture: a family sets out at dawn along the woven road, towards a distant arcade.
import { s } from './dom.ts'
import { figure } from './people.ts'

const HORIZON = 300
const X = 600
/** Ground distance to screen height. Distance 1 is the bottom edge. */
const row = (z: number): number => HORIZON + 500 / z
const half = (z: number): number => 250 / z
const point = (u: number, z: number): string => `${(X + u * half(z)).toFixed(1)} ${row(z).toFixed(1)}`
const quad = (u0: number, u1: number, z0: number, z1: number): string =>
  `M${point(u0, z0)}L${point(u1, z0)}L${point(u1, z1)}L${point(u0, z1)}z`

/** The band's stripes, triangles and diamonds, laid out in perspective. */
function road(): SVGElement {
  const paths = { ink: '', white: '', gold: '' }
  const repeat = 0.62
  const across = 4
  for (let z = 0.66; z < 9; z += repeat) {
    const mid = z + repeat * 0.58
    paths.ink += quad(-0.86, 0.86, z, z + 0.06)
    paths.white += quad(-0.86, 0.86, z + 0.06, z + 0.1)
    for (let i = 0; i < across; i++) {
      const u = -0.86 + (1.72 / across) * (i + 0.5)
      const w = 0.86 / across
      const tall = repeat * 0.36
      const diamond = (k: number): string => `M${point(u - w * k, mid)}L${point(u, mid - tall * k)}L${point(u + w * k, mid)}L${point(u, mid + tall * k)}z`
      paths.gold += diamond(0.94)
      paths.ink += diamond(0.6)
      paths.white += diamond(0.26)
    }
  }
  const strip = (u0: number, u1: number): string => quad(u0, u1, 0.7, 40)
  return s('g', {},
    s('path', { d: strip(-1, 1), fill: '#A3173A' }),
    s('path', { d: paths.gold, fill: '#F0B429' }), s('path', { d: paths.ink, fill: '#17213D' }), s('path', { d: paths.white, fill: '#FFFFFF' }),
    s('path', { d: strip(-1, -0.93) + strip(0.93, 1), fill: '#17213D' }), s('path', { d: strip(-0.93, -0.88) + strip(0.88, 0.93), fill: '#FFFFFF' }))
}

/** Distant arches with four plain minarets. */
function arcade(): SVGElement {
  const g = s('g')
  const minaret = (x: number, top: number): void => {
    g.append(s('path', { class: 'sc-stone-far', d: `M${x - 6} 300V${top + 40}h12V300zM${x - 9} ${top + 40}h18v-6h-18zM${x - 4.5} ${top + 34}V${top + 14}h9v20zM${x - 4.5} ${top + 14}L${x} ${top}l4.500 14z` }))
  }
  for (const [x, top] of [[438, 168], [762, 168], [508, 190], [692, 190]] as const) minaret(x, top)
  g.append(s('path', { class: 'sc-stone', d: 'M330 304V252H560V304zM640 304V252H870V304zM330 252v-5H560v5zM640 252v-5H870v5zM556 306V238h88V306z' }))
  let holes = ''
  const arch = (x: number, w: number, base: number, spring: number): string =>
    `M${x} ${base}V${spring}Q${x} ${spring - w * 0.55} ${x + w / 2} ${spring - w * 0.8}Q${x + w} ${spring - w * 0.55} ${x + w} ${spring}V${base}z`
  for (let i = 0; i < 9; i++) holes += arch(337 + i * 24.500, 15, 304, 276) + arch(651 + i * 24.500, 15, 304, 276)
  g.append(s('path', { class: 'sc-arch', d: holes }), s('path', { class: 'sc-gate', d: arch(577, 46, 306, 278) }))
  return g
}

function family(): SVGElement {
  const g = s('g')
  const walkers = [
    ['tariq', 0.62, 3.25, 0.68], ['nadia', -0.3, 3.4, 0.66], ['sami', 0.2, 3.1, 0.7], ['hana', -0.74, 3.15, 0.69], ['salma', -0.02, 4.7, 0.46],
  ] as const
  for (const [id, u, z, size] of [...walkers].sort((a, b) => b[2] - a[2])) {
    const x = X + u * half(z)
    const y = row(z)
    g.append(
      s('polygon', { class: 'sc-shadow', points: `${x - 13 * size * 1.5},${y} ${x + 13 * size * 1.5},${y} ${x + (x - X) * 0.5 + 34 * size},${y + 88 * size} ${x + (x - X) * 0.5 - 34 * size},${y + 88 * size}` }),
      s('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size})` },
        ...(id === 'salma' ? [s('path', { d: 'M30 -80V-232', stroke: '#6B4A35', 'stroke-width': 4 }), s('path', { d: 'M30 -232L74 -218L30 -202z', fill: '#2FA36B' })] : []),
        figure(id, true)))
  }
  return g
}

export function openingScene(): SVGElement {
  const facet = (d: string, name: string): SVGElement => s('path', { d, class: name })
  return s('svg', { class: 'scene', viewBox: '0 0 1200 1000', preserveAspectRatio: 'xMidYMin slice', 'aria-hidden': 'true', focusable: 'false' },
    facet('M0 0H1200V1000H0z', 'sc-sky1'),
    facet('M0 128L300 104L640 122L960 98L1200 120V400H0z', 'sc-sky2'),
    facet('M0 186L260 170L560 184L900 166L1200 182V400H0z', 'sc-sky3'),
    facet('M0 232L340 220L600 230L880 218L1200 234V400H0z', 'sc-sky4'),
    s('circle', { cx: X, cy: 272, r: 88, class: 'sc-sun2' }), s('circle', { cx: X, cy: 272, r: 60, class: 'sc-sun' }),
    facet('M0 300V214L90 182L190 226L262 204L360 262L420 300zM1200 300V200L1110 168L1010 222L930 206L850 262L780 300z', 'sc-hill2'),
    facet('M0 300V252L70 226L170 268L300 300zM1200 300V244L1120 232L1030 270L900 300z', 'sc-hill1'),
    arcade(),
    facet('M0 299H1200V1000H0z', 'sc-ground1'),
    facet('M0 330L420 299H780L1200 322V360L800 330L420 336L0 372z', 'sc-ground2'),
    facet('M0 1000V470L330 400L480 1000zM1200 1000V440L930 390L750 1000z', 'sc-ground3'),
    road(), family())
}
