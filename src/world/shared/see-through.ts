// Roofs and tree tops between the camera and the pilgrim turn thin, so they never hide who you are walking with.
import { Mesh, type BufferGeometry, type MeshLambertMaterial, type Object3D } from 'three'
import type { Vec2 } from '../../types.ts'
import type { Kit } from './kit.ts'

export type Cover = { x: number; z: number; y: number; halfX: number; halfZ: number }

/** `material` is the cover's own: its opacity changes just before each drawing. */
export function addCover(kit: Kit, shape: BufferGeometry, material: MeshLambertMaterial, at: Cover, player: Vec2, name: string): Object3D {
  material.transparent = true
  const mesh = new Mesh(kit.own(shape), kit.own(material))
  mesh.name = name
  mesh.castShadow = kit.shadows
  mesh.matrixAutoUpdate = false
  mesh.renderOrder = 5
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const eye = camera.position, head = 1.1
    let clear = 1
    if (eye.y > at.y) {
      // Where the line from the eye to the pilgrim passes through the height of the cover.
      const t = (eye.y - at.y) / (eye.y - head)
      const dx = Math.abs(eye.x + (player.x - eye.x) * t - at.x) - at.halfX, dz = Math.abs(eye.z + (player.z - eye.z) * t - at.z) - at.halfZ
      clear = Math.min(1, Math.max(0, Math.max(dx, dz) / 1.4))
    }
    // The eye itself may be among the leaves: then almost nothing is left of them.
    const out = Math.max(Math.abs(eye.x - at.x) - at.halfX, Math.abs(eye.z - at.z) - at.halfZ, (Math.abs(eye.y - at.y) - 1) * 1.5)
    const least = 0.04 + 0.16 * Math.min(1, Math.max(0, out / 1.5))
    material.opacity = Math.min(least + (1 - least) * clear * clear * (3 - 2 * clear), 0.04 + 0.96 * Math.min(1, Math.max(0, out / 1.5)))
  }
  kit.root.add(mesh)
  return mesh
}
