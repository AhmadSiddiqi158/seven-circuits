// Paving for outdoor places, drawn in code.
import { BufferAttribute, CanvasTexture, Color, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type BufferGeometry, type ColorRepresentation } from 'three'
import type { Hour } from './hours.ts'
import { seeded } from './textures.ts'

/** Paving stones in a running bond. `across` stones lie side by side; each is twice as wide as it is deep. */
export function paverTexture(size: number, across: number, joint: string): CanvasTexture {
  const image = document.createElement('canvas')
  image.width = image.height = size
  const pen = image.getContext('2d')!, random = seeded(12), w = size / across, h = w / 2, gap = Math.max(1, size / 320)
  pen.fillStyle = joint
  pen.fillRect(0, 0, size, size)
  for (let r = 0; r < across * 2; r++) {
    for (let c = 0; c < across; c++) {
      const level = 234 + Math.round(random() * 21), warm = Math.round(random() * 5), x = (c + (r % 2) / 2) * w
      pen.fillStyle = `rgb(${level}, ${level - warm}, ${level - warm * 2})`
      for (const shift of [0, -size]) pen.fillRect(x + shift + gap / 2, r * h + gap / 2, w - gap, h - gap)
    }
  }
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** A level surface with a texture that repeats every `every` metres, lined up with the world. */
export function surface(width: number, depth: number, at: { x: number; y: number; z: number }, every: number, colour: ColorRepresentation): BufferGeometry {
  const shape = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(at.x, at.y, at.z)
  const p = shape.getAttribute('position'), uv = shape.getAttribute('uv'), base = new Color(colour), paint = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, p.getX(i) / every, -p.getZ(i) / every)
    paint.set([base.r, base.g, base.b], i * 3)
  }
  return shape.setAttribute('color', new BufferAttribute(paint, 3))
}

export const groundMaterial = (map: CanvasTexture, hour: Hour, layer = 0, glow = 0.6): MeshLambertMaterial => new MeshLambertMaterial({
  map, vertexColors: true, emissive: '#fff0d6', emissiveMap: map, emissiveIntensity: hour.floorGlow * glow,
  ...(layer ? { polygonOffset: true, polygonOffsetFactor: -layer * 0.5, polygonOffsetUnits: -layer * 0.5 } : {}),
})
