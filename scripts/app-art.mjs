// Draws the iPhone app's icon and launch picture into the Xcode project: the Kaaba, cut from gold.
// The band and the door are the background showing through. No writing on it, on purpose.
// Plain RGB on purpose: the App Store refuses an icon with see-through parts.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const NIGHT = [0x17, 0x21, 0x3D], GOLD = [0xF0, 0xB4, 0x29], CLOTH = [0x17, 0x17, 0x1C], CLOTH_SIDE = [0x2F, 0x2F, 0x3A]
const INTO = 'ios/App/App/Assets.xcassets'

// The upright edges on a 1024 by 1024 drawing: x, top, bottom. Two walls meet at the middle one.
const LEFT = [122.4, 250, 759.2], CORNER = [595.5, 186, 826], RIGHT = [873.7, 230.5, 775.9]
const BAND = [.16, .27], DOOR = { from: .32, to: .74, top: .44, bottom: .9 }
const CURVE = 229                                                    // the launch picture's rounded corners

/** The colour of the icon at a point. */
function icon(x, y) {
  if (x < LEFT[0] || x > RIGHT[0]) return GOLD
  const side = x > CORNER[0]
  const [a, b] = side ? [CORNER, RIGHT] : [LEFT, CORNER]
  const across = (x - a[0]) / (b[0] - a[0])
  const top = a[1] + (b[1] - a[1]) * across, bottom = a[2] + (b[2] - a[2]) * across
  const down = (y - top) / (bottom - top)
  if (down < 0 || down > 1 || (down > BAND[0] && down < BAND[1])) return GOLD
  if (side && across > DOOR.from && across < DOOR.to && down > DOOR.top && down < DOOR.bottom) return GOLD
  return side ? CLOTH_SIDE : CLOTH
}

/** The icon as a rounded tile on the night blue. */
function tile(x, y) {
  const dx = Math.max(CURVE - x, x - (1024 - CURVE), 0), dy = Math.max(CURVE - y, y - (1024 - CURVE), 0)
  return x < 0 || x > 1024 || y < 0 || y > 1024 || Math.hypot(dx, dy) > CURVE ? NIGHT : icon(x, y)
}

/** `part` is how much of the picture's width the drawing takes. */
function png(size, part, at) {
  const FINE = 4
  const scale = 1024 / (size * part), from = (size * (1 - part)) / 2
  const rows = Buffer.alloc(size * (size * 3 + 1))
  let o = 0
  for (let y = 0; y < size; y++) {
    o++                                                             // each row starts with 0: no filter
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0
      for (let i = 0; i < FINE * FINE; i++) {
        const c = at((x + ((i % FINE) + .5) / FINE - from) * scale, (y + (Math.floor(i / FINE) + .5) / FINE - from) * scale)
        r += c[0]; g += c[1]; b += c[2]
      }
      for (const v of [r, g, b]) rows[o++] = Math.round(v / (FINE * FINE))
    }
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8)
  const chunk = (type, body) => {
    const data = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(data.length + 8)
    out.writeUInt32BE(body.length, 0); data.copy(out, 4); out.writeUInt32BE(crc32(data), data.length + 4)
    return out
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

writeFileSync(`${INTO}/AppIcon.appiconset/AppIcon-512@2x.png`, png(1024, 1, icon))
const launch = png(2732, .16, tile)
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) writeFileSync(`${INTO}/Splash.imageset/${name}`, launch)
console.log('Icon and launch picture drawn')
