// Textures drawn in code. Nothing is loaded.
import { CanvasTexture, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type BufferGeometry } from 'three'

function canvas(width: number, height: number): { image: HTMLCanvasElement; pen: CanvasRenderingContext2D } {
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  return { image, pen: image.getContext('2d')! }
}

/** The same numbers every time, so a place never looks different after a reload. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type MarbleOptions = { size: number; tiles: number; joint: string; inlay: string; seed?: number }

/** Polished pale slabs with thin joints and a small inlay at some crossings. Tints the colour below it. */
export function marbleTexture({ size, tiles, joint, inlay, seed = 7 }: MarbleOptions): CanvasTexture {
  const { image, pen } = canvas(size, size)
  const random = seeded(seed), step = size / tiles
  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const level = 241 + Math.round(random() * 13), warm = Math.round(random() * 3)
      pen.fillStyle = `rgb(${level}, ${level - warm / 2}, ${level - 1 - warm})`
      pen.fillRect(c * step, r * step, step + 1, step + 1)
      pen.save()
      pen.beginPath()
      pen.rect(c * step, r * step, step, step)
      pen.clip()
      for (let v = 0; v < 2; v++) {
        let x = (c + random()) * step, y = r * step - 4
        const slant = (random() - 0.5) * 0.9
        pen.strokeStyle = `rgba(150, 148, 146, ${0.05 + random() * 0.09})`
        pen.lineWidth = (0.6 + random() * 2.2) * (size / 1024)
        pen.beginPath()
        pen.moveTo(x, y)
        while (y < (r + 1) * step + 4) {
          y += step / 7
          x += (slant + (random() - 0.5) * 0.9) * (step / 7)
          pen.lineTo(x, y)
        }
        pen.stroke()
      }
      pen.restore()
    }
  }
  pen.strokeStyle = joint
  pen.lineWidth = Math.max(1, size / 420)
  for (let i = 0; i <= tiles; i++) {
    pen.beginPath()
    pen.moveTo(i * step, 0); pen.lineTo(i * step, size)
    pen.moveTo(0, i * step); pen.lineTo(size, i * step)
    pen.stroke()
  }
  pen.fillStyle = inlay
  const d = step * 0.11
  for (let r = 0; r <= tiles; r++) {
    for (let c = 0; c <= tiles; c++) {
      if (r % 2 || c % 2) continue
      const x = c * step, y = r * step
      pen.beginPath()
      pen.moveTo(x, y - d); pen.lineTo(x + d, y); pen.lineTo(x, y + d); pen.lineTo(x - d, y)
      pen.fill()
    }
  }
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

export type SignStyle = { text: string; ink: string; board?: string; edge?: string }

/** English signs, all drawn on one texture. `plane` gives a board that shows one of them, facing +z. */
export function signSheet(signs: SignStyle[]): { texture: CanvasTexture; plane(index: number, width: number): BufferGeometry } {
  const width = 512, row = 144, gap = 8     // the gap keeps neighbours out of each other's edges
  const { image, pen } = canvas(width, row * signs.length)
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  signs.forEach(({ text, ink, board, edge }, i) => {
    const y = i * row
    if (board) {
      pen.fillStyle = edge ?? board
      pen.fillRect(0, y + gap, width, row - gap * 2)
      pen.fillStyle = board
      pen.fillRect(7, y + gap + 7, width - 14, row - gap * 2 - 14)
    }
    let size = 76
    do pen.font = `600 ${size}px system-ui, "Segoe UI", Roboto, sans-serif`
    while (pen.measureText(text).width > width - 56 && (size -= 4) > 20)
    pen.fillStyle = ink
    pen.fillText(text, width / 2, y + row / 2 + 4)
  })
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return {
    texture,
    plane(index, size) {
      const shape = new PlaneGeometry(size, (size * (row - gap * 2)) / width)
      const uv = shape.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (index * row + gap + (1 - uv.getY(i)) * (row - gap * 2)) / (row * signs.length))
      return shape
    },
  }
}
