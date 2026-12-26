import {
  BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial,
  NeutralToneMapping, type Object3D, PCFShadowMap, PerspectiveCamera, Plane, Points, PointsMaterial, Raycaster, Scene, SphereGeometry,
  Vector2, Vector3, WebGLRenderer,
} from 'three'
import type { Act, Vec2 } from '../types.ts'
import { disposeTree } from './dispose.ts'
import { createBlobShadow } from './markers.ts'
import { seeded, smoothstep } from './maths.ts'
import { createQualityMonitor } from './quality.ts'
import { textZoom } from '../platform.ts'

export type Time = Act['time']
type Preset = {
  top: number; horizon: number; glow: number      // sky, and the light around the sun
  sun: number; sunPower: number; from: [number, number, number]
  above: number; below: number; fill: number      // hemisphere light
  fog: [number, number]; stars: boolean
}
const PRESETS: Record<Time, Preset> = {
  day:   { top: 0x7dbfe0, horizon: 0xdcebf2, glow: 0xfff6e0, sun: 0xfff5e6, sunPower: 2.7, from: [-0.55, 1, 0.5],
           above: 0xe2eefc, below: 0xd6d0c6, fill: 2.1, fog: [70, 260], stars: false },
  dawn:  { top: 0x6f93c8, horizon: 0xf7d3c4, glow: 0xffe2b0, sun: 0xffd2a6, sunPower: 2.3, from: [0.9, 0.6, 0.35],
           above: 0xcfd8f2, below: 0xb99c8c, fill: 2.0, fog: [60, 220], stars: false },
  dusk:  { top: 0x3f4a80, horizon: 0xf0a878, glow: 0xffd08a, sun: 0xffb27a, sunPower: 2.2, from: [-0.9, 0.55, 0.3],
           above: 0xc4c0e0, below: 0xb08c7c, fill: 2.5, fog: [60, 220], stars: false },
  night: { top: 0x0e1730, horizon: 0x2a3866, glow: 0x3d4d80, sun: 0xb9ccff, sunPower: 1.5, from: [0.5, 1, 0.55],
           above: 0x93a6dc, below: 0x4e4e66, fill: 2.6, fog: [55, 200], stars: true },
}
const SHADOW_REACH = 15
const SKY = 420

export function webglAvailable(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext() // browsers allow only a few at once
    return gl !== null
  } catch {
    return false
  }
}

export interface View {
  readonly scene: Scene
  readonly camera: PerspectiveCamera
  readonly canvas: HTMLCanvasElement
  /** False once shadows are off, by choice or to keep the speed up. */
  readonly shadows: boolean
  setTime(time: Time): void
  /** Point on the ground (y = 0) under a screen position, or null for the sky. */
  pickGround(clientX: number, clientY: number): Vec2 | null
  /** Draws a frame. `pilgrim` is where the light and shadow are centred; `dt` feeds the automatic quality. */
  /** `height` is that of the ground under the pilgrim. */
  render(pilgrim: Vec2, dt: number, height?: number): void
  /** Prepares the shaders of something that is not on screen yet, so that showing it does not stutter. */
  warm(root: Object3D): Promise<unknown>
  info(): { calls: number; triangles: number; geometries: number; textures: number; pixelRatio: number }
  loseContext(): void
  dispose(): void
}

export type ViewOptions = {
  quality: 'auto' | 'low' | 'high'
  /** Drawing is slow. Called at most twice, for the caller to take people out of the crowd. */
  onReduceCrowd?(): void
  onContextLost?(): void
  onContextRestored?(): void
}

/** Draws into `host` and follows its size. Call webglAvailable() first: this throws without WebGL 2. */
export function createRenderer(host: HTMLElement, options: ViewOptions): View {
  const low = options.quality === 'low'
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  let ratio = Math.min(window.devicePixelRatio, low ? 1.5 : 2)
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = !low
  renderer.shadowMap.type = PCFShadowMap
  canvas.tabIndex = 0
  host.append(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(50, 1, 0.2, SKY * 1.2)
  const sun = new DirectionalLight()
  sun.castShadow = !low
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.03
  sun.shadow.bias = -0.0004
  Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 90 })
  const fill = new HemisphereLight()
  const blob = createBlobShadow(0.6)
  blob.visible = low
  const sky = createSky()
  const fog = new Fog(0xffffff, 60, 240)
  scene.fog = fog
  scene.add(sun, sun.target, fill, blob, sky.root)

  const lightFrom = new Vector3(0, 1, 0)
  const resize = (): void => {
    const { clientWidth: w, clientHeight: h } = host
    if (w === 0 || h === 0) return
    renderer.setPixelRatio(ratio * textZoom()) // as sharp as without large text
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  const lost = (): void => options.onContextLost?.()
  const restored = (): void => options.onContextRestored?.()
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', restored)

  const monitor = options.quality !== 'auto' ? null : createQualityMonitor((step) => {
    if (step === 'pixelRatio') {
      ratio = Math.max(1, ratio * 0.75)
      resize()
    } else if (step === 'shadows') {
      sun.castShadow = false
      blob.visible = true
    } else options.onReduceCrowd?.()
  }, ratio > 1.5 ? 2 : ratio > 1 ? 1 : 0)

  const ray = new Raycaster(), ground = new Plane(new Vector3(0, 1, 0)), hit = new Vector3(), screen = new Vector2()

  return {
    scene, camera, canvas,
    get shadows() { return sun.castShadow },
    setTime(time) {
      const p = PRESETS[time]
      lightFrom.set(...p.from).normalize()
      sun.color.set(p.sun)
      sun.intensity = p.sunPower
      fill.color.set(p.above)
      fill.groundColor.set(p.below)
      fill.intensity = p.fill
      fog.color.set(p.horizon)
      fog.near = p.fog[0]
      fog.far = p.fog[1]
      sky.paint(p, lightFrom)
    },
    pickGround(clientX, clientY) {
      const box = canvas.getBoundingClientRect()
      screen.set(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2)
      ray.setFromCamera(screen, camera)
      return ray.ray.intersectPlane(ground, hit) && ray.ray.origin.distanceTo(hit) < 160 ? { x: hit.x, z: hit.z } : null
    },
    render(pilgrim, dt, height = 0) {
      // Move the shadow in whole texels, or its edges crawl while walking.
      const texel = (SHADOW_REACH * 2) / 1024
      const x = Math.round(pilgrim.x / texel) * texel, z = Math.round(pilgrim.z / texel) * texel
      sun.target.position.set(x, 0, z)
      sun.position.copy(lightFrom).multiplyScalar(45).add(sun.target.position)
      blob.position.set(pilgrim.x, height + 0.015, pilgrim.z)
      sky.root.position.copy(camera.position)
      renderer.render(scene, camera)
      monitor?.frame(dt)
    },
    warm: (root) => renderer.compileAsync(root, camera, scene),
    info: () => ({
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, pixelRatio: ratio,
    }),
    loseContext: () => renderer.forceContextLoss(),
    dispose() {
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      disposeTree(scene)
      renderer.dispose()
      canvas.remove()
    },
  }
}

function createSky() {
  const dome = new SphereGeometry(SKY, 32, 20)
  const spots = dome.getAttribute('position')
  dome.setAttribute('color', new BufferAttribute(new Float32Array(spots.count * 3), 3))
  const root = new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false, toneMapped: false }))
  root.renderOrder = -10
  root.frustumCulled = false

  const random = seeded(4)
  const points = Array.from({ length: 260 }, () => {
    const up = 0.12 + random() * 0.85, turn = random() * Math.PI * 2, flat = Math.sqrt(1 - up * up)
    return new Vector3(Math.cos(turn) * flat, up, Math.sin(turn) * flat).multiplyScalar(SKY * 0.95)
  })
  const stars = new Points(new BufferGeometry().setFromPoints(points),
    new PointsMaterial({ color: 0xdfe6ff, size: 1.8, sizeAttenuation: false, fog: false, depthWrite: false, transparent: true, opacity: 0.8 }))
  stars.renderOrder = -9
  root.add(stars)

  return {
    root,
    paint(p: Preset, from: Vector3): void {
      stars.visible = p.stars
      const top = new Color(p.top), horizon = new Color(p.horizon), glow = new Color(p.glow)
      const colors = dome.getAttribute('color')
      const direction = new Vector3(), c = new Color()
      for (let i = 0; i < spots.count; i++) {
        direction.fromBufferAttribute(spots, i).normalize()
        c.copy(horizon).lerp(top, smoothstep(direction.y, 0.02, 0.6))
        c.lerp(glow, 0.6 * smoothstep(direction.dot(from), 0.75, 1))
        colors.setXYZ(i, c.r, c.g, c.b)
      }
      colors.needsUpdate = true
    },
  }
}
