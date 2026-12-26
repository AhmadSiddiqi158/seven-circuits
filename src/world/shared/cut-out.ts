// Opens a soft hole in whatever stands between the camera and the pilgrim, so low buildings need not push the camera about.
import { Vector3, type Material, type Mesh, type Object3D } from 'three'
import type { Vec2 } from '../../types.ts'

const CHEST = 1

/** Patches every material under `root` that `applies` to. Call the result with the pilgrim's place, and the height of the ground there, in each step. */
export function cutOut(root: Object3D, applies: (name: string) => boolean): (player: Vec2, ground?: number) => void {
  const pilgrim = { value: new Vector3(0, CHEST, 0) }, seen = new Set<Material>()
  root.traverse((thing) => {
    const material = (thing as Mesh).material as Material | undefined
    if (!material || seen.has(material) || !applies(thing.name)) return
    seen.add(material)
    const before = material.onBeforeCompile
    // Built on the name of any earlier patch: two materials with one name share one program, even when their lists differ in length.
    const key = `cut-out ${material.customProgramCacheKey()}`
    material.customProgramCacheKey = () => key
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer)
      shader.uniforms.pilgrim = pilgrim
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFromEye;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n\tvFromEye = mvPosition.xyz;')
      // From the eye, at the origin, to the pilgrim: a cone that is wide at the eye and as wide as a person at the end.
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFromEye;\nuniform vec3 pilgrim;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
	{
		vec3 line = (viewMatrix * vec4(pilgrim, 1.0)).xyz;
		float along = dot(vFromEye, line) / dot(line, line);
		if (along < 0.965) {
			float reach = mix(2.1, 1.15, clamp(along, 0.0, 1.0));
			float solid = smoothstep(reach * 0.72, reach, distance(vFromEye, line * clamp(along, 0.0, 1.0)));
			float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
			if (solid <= grain) discard;
		}
	}`)
    }
  })
  return ({ x, z }, ground = 0) => pilgrim.value.set(x, ground + CHEST, z)
}
