// Posts and boards that share one mesh dissolve one at a time while they stand between the camera and the pilgrim.
import { Vector4, type Material, type Mesh, type Object3D } from 'three'
import type { Vec2 } from '../../types.ts'

/** `reach`: everything this near to the spot belongs to it. `half`: half the width of what hides the view. */
export type Upright = Vec2 & { reach: number; half: number; /** Half the length of a long board, along x. */ along?: number }

/** Shortest way between the line of sight, from `eye` over (dx, dz), and an upright. Both ends of each line and their crossing are tried. */
function gap(eye: Vec2, dx: number, dz: number, { x, z, along = 0 }: Upright): number {
  // Stops short of the pilgrim, so a post beside them stays whole.
  const clamp = (t: number) => Math.min(0.88, Math.max(0, t)), length = dx * dx + dz * dz || 1
  const tries = [0, 0.88, ...[-along, along].map((a) => clamp(((x + a - eye.x) * dx + (z - eye.z) * dz) / length)), dz ? clamp((z - eye.z) / dz) : 0]
  return Math.min(...tries.map((t) => {
    const px = eye.x + dx * t
    return Math.hypot(px - Math.min(x + along, Math.max(x - along, px)), eye.z + dz * t - z)
  }))
}

/** Works on meshes whose points are already in world space, as Kit makes them. `player` is read before each drawing. */
export function standAside(root: Object3D, names: ReadonlySet<string>, spots: readonly Upright[], player: Vec2): void {
  const uprights = { value: spots.map((s) => new Vector4(s.x, s.z, s.reach, 1)) }, key = `stand-aside ${spots.length}`
  const look = (eye: { x: number; z: number }) => {
    const dx = player.x - eye.x, dz = player.z - eye.z
    spots.forEach((s, i) => {
      const free = Math.min(1, Math.max(0, (gap(eye, dx, dz, s) - s.half - 0.35) / 0.9))
      uprights.value[i]!.w = free * free * (3 - 2 * free)
    })
  }
  root.traverse((thing) => {
    if (!names.has(thing.name)) return
    const material = (thing as Mesh).material as Material, before = material.onBeforeCompile, name = `${key} ${material.customProgramCacheKey()}`
    thing.onBeforeRender = (_renderer, _scene, camera) => look(camera.position)
    material.customProgramCacheKey = () => name
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer)
      shader.uniforms.uprights = uprights
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform vec4 uprights[${spots.length}];\nvarying float vStays;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
	vStays = 1.0;
	for (int i = 0; i < ${spots.length}; i++) if (distance(position.xz, uprights[i].xy) < uprights[i].z) vStays = min(vStays, uprights[i].w);`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vStays;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
	if (vStays < 0.999 && vStays <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;`)
    }
  })
}
