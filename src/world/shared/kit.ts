// Collects painted shapes into few meshes, and frees everything a place made.
import {
  BufferAttribute, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, Object3D, Vector3,
  type ColorRepresentation, type Material, type Texture,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Placement = {
  x?: number; y?: number; z?: number; turn?: number; tilt?: number; roll?: number
  scale?: number | [number, number, number]
}
const helper = new Object3D()
export function placed({ x = 0, y = 0, z = 0, turn = 0, tilt = 0, roll = 0, scale = 1 }: Placement): Matrix4 {
  helper.position.set(x, y, z)
  helper.rotation.set(tilt, turn, roll, 'YXZ')
  if (typeof scale === 'number') helper.scale.setScalar(scale)
  else helper.scale.set(...scale)
  helper.updateMatrix()
  return helper.matrix.clone()
}

export type AddOptions = {
  at?: Placement | Matrix4
  /** Brightness at a point of the shape, in its own space: soft shading painted into the corners. */
  tone?: (p: Vector3, normal: Vector3) => number
  /** Rounded instead of faceted. */
  smooth?: boolean
  /** Leaves out faces nobody can see, by the way they point. */
  skip?: (normal: Vector3) => boolean
}

/** Shapes that share one material. Each part has its own flat colour, so a whole building is one draw call. */
export class Batch {
  private readonly parts: BufferGeometry[] = []
  private readonly withUv: boolean
  constructor(withUv = false) { this.withUv = withUv }

  get empty(): boolean { return this.parts.length === 0 }

  add(shape: BufferGeometry, colour: ColorRepresentation, { at, tone, smooth = false, skip }: AddOptions = {}): this {
    let part = shape.index ? shape.toNonIndexed() : shape
    if (part !== shape) shape.dispose()
    if (skip) part = without(part, skip)
    if (!smooth || !part.getAttribute('normal')) part.computeVertexNormals()
    for (const name of Object.keys(part.attributes)) {
      if (name !== 'position' && name !== 'normal' && !(this.withUv && name === 'uv')) part.deleteAttribute(name)
    }
    part.clearGroups()
    const position = part.getAttribute('position'), normal = part.getAttribute('normal')
    const colours = new Float32Array(position.count * 3)
    const base = new Color(colour), p = new Vector3(), n = new Vector3()
    for (let i = 0; i < position.count; i++) {
      const level = tone ? tone(p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i)) : 1
      colours.set([base.r * level, base.g * level, base.b * level], i * 3)
    }
    part.setAttribute('color', new BufferAttribute(colours, 3))
    if (at) part.applyMatrix4(at instanceof Matrix4 ? at : placed(at))
    this.parts.push(part)
    return this
  }

  build(): BufferGeometry {
    const merged = mergeGeometries(this.parts)
    for (const part of this.parts) part.dispose()
    this.parts.length = 0
    return merged
  }
}

function without(shape: BufferGeometry, skip: (normal: Vector3) => boolean): BufferGeometry {
  shape.computeVertexNormals()
  const from = shape.getAttribute('position'), normal = shape.getAttribute('normal'), n = new Vector3(), kept: number[] = []
  for (let i = 0; i < from.count; i += 3) {
    if (skip(n.fromBufferAttribute(normal, i))) continue
    for (let c = i; c < i + 3; c++) kept.push(from.getX(c), from.getY(c), from.getZ(c))
  }
  shape.dispose()
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(kept), 3))
}

/** Makes the light a material gives off follow the painted colours, so dark parts stay dark at night. */
export function glowInOwnColour<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= vColor.rgb;')
  }
  return material
}

type Owned = { dispose(): void }
export type MeshOptions = { name?: string; cast?: boolean; receive?: boolean; order?: number }

/** Remembers every geometry, material and texture of one place, so nothing stays on the graphics card. */
export class Kit {
  private readonly owned = new Set<Owned>()
  readonly root: Object3D
  readonly shadows: boolean
  constructor(root: Object3D, shadows: boolean) { this.root = root; this.shadows = shadows }

  own<T extends Material | Texture | BufferGeometry>(item: T): T {
    this.owned.add(item)
    return item
  }

  mesh(shape: Batch | BufferGeometry, material: Material, options: MeshOptions = {}): Mesh | null {
    if (shape instanceof Batch && shape.empty) return null
    const mesh = new Mesh(this.own(shape instanceof Batch ? shape.build() : shape), this.own(material))
    return this.place(mesh, options)
  }

  instances(shape: Batch, material: Material, at: Matrix4[], options: MeshOptions = {}): InstancedMesh | null {
    if (shape.empty || at.length === 0) return null
    const mesh = new InstancedMesh(this.own(shape.build()), this.own(material), at.length)
    at.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.computeBoundingSphere()
    this.owned.add(mesh)
    return this.place(mesh, options)
  }

  private place<T extends Mesh>(mesh: T, { name = '', cast = false, receive = false, order = 0 }: MeshOptions): T {
    mesh.name = name
    mesh.castShadow = cast && this.shadows
    mesh.receiveShadow = receive && this.shadows
    mesh.renderOrder = order
    mesh.matrixAutoUpdate = false
    this.root.add(mesh)
    return mesh
  }

  dispose(): void {
    for (const item of this.owned) item.dispose()
    this.owned.clear()
    this.root.removeFromParent()
  }
}
