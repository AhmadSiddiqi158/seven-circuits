// Development page for looking at Masjid al-Haram alone: hours, quality, follow-camera views and a debug overlay.
// Options in the address, for screenshots: ?time=night&view=ring:0.5&quality=low&debug&bare&shadows
import {
  BufferGeometry, CapsuleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, LineBasicMaterial, LineSegments, Mesh,
  MeshLambertMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { PlaceOptions, Vec2 } from '../types.ts'
import { place } from '../world/haram/index.ts'

// Simple lights with the strengths of src/engine/renderer.ts, so colours look the same here as in the game.
type Light = { sun: string; sunPower: number; from: [number, number, number]; above: string; below: string; fill: number; sky: string; fog: [string, number, number] }
const LIGHTS: Record<PlaceOptions['time'], Light> = {
  day: { sun: '#fff0d8', sunPower: 2.3, from: [-55, 100, 50], above: '#e2eefc', below: '#c9b79c', fill: 1.3, sky: '#a9d3e8', fog: ['#dcebf2', 70, 260] },
  dawn: { sun: '#ffd2a6', sunPower: 1.9, from: [90, 60, 35], above: '#cfd8f2', below: '#b99c8c', fill: 1.35, sky: '#c9b9cc', fog: ['#f7d3c4', 60, 220] },
  dusk: { sun: '#ffb27a', sunPower: 1.8, from: [-90, 55, 30], above: '#b7b4dc', below: '#a07868', fill: 1.3, sky: '#b08a8c', fog: ['#f0a878', 60, 220] },
  night: { sun: '#b9ccff', sunPower: 1.2, from: [50, 100, 55], above: '#93a6dc', below: '#4e4e66', fill: 1.35, sky: '#16213f', fog: ['#2a3866', 55, 200] },
}

const query = new URLSearchParams(location.search)
const TIMES = ['day', 'dusk', 'night', 'dawn'] as const
let time = (query.get('time') ?? 'day') as PlaceOptions['time']
let quality = (query.get('quality') ?? 'high') as PlaceOptions['quality']
let view = query.get('view') ?? 'view'
let debug = query.has('debug')
document.body.classList.toggle('bare', query.has('bare'))

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.shadowMap.enabled = query.has('shadows')
renderer.toneMapping = NeutralToneMapping
renderer.shadowMap.type = PCFShadowMap
document.body.prepend(renderer.domElement)
const scene = new Scene()
const camera = new PerspectiveCamera(50, 1, 0.1, 600)
const controls = new OrbitControls(camera, renderer.domElement)
const sky = new HemisphereLight(), sun = new DirectionalLight()
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 })
sun.shadow.normalBias = 0.05
scene.add(sky, sun)

// A plain stand-in for the pilgrim, to judge sizes.
const pilgrim = new Mesh(new CapsuleGeometry(0.32, 1.1, 4, 10).translate(0, 0.87, 0), new MeshLambertMaterial({ color: '#fbfbf7' }))
scene.add(pilgrim)

let current = place.create({ quality, reducedMotion: false, time })
function rebuild(): void {
  current.dispose()
  current = place.create({ quality, reducedMotion: false, time })
  light()
}
function light(): void {
  const l = LIGHTS[time]
  scene.add(current.root)
  scene.background = new Color(l.sky)
  scene.fog = new Fog(...l.fog)
  sky.color.set(l.above); sky.groundColor.set(l.below); sky.intensity = l.fill
  sun.color.set(l.sun); sun.intensity = l.sunPower
  sun.position.set(...l.from).multiplyScalar(0.7)
}

// --- Views: the follow camera and the tawaf camera --------------
const { ring } = place.map.circuit!
const phone = () => innerWidth < 480
function follow(at: Vec2, heading: number): void {
  const [back, up] = phone() ? [8.5, 5.4] : [8, 4.8]
  const f = { x: Math.sin(heading), z: Math.cos(heading) }
  camera.position.set(at.x - f.x * back, up, at.z - f.z * back)
  controls.target.set(at.x + f.x * 3, 1.6, at.z + f.z * 3)
  pilgrim.position.set(at.x, 0, at.z)
}
function tawaf(turn: number): void {
  const t = Math.atan2(-(8.5 - ring.z) / ring.rz, 7.2 / ring.rx) + turn * Math.PI * 2
  const at = { x: ring.x + ring.rx * Math.cos(t), z: ring.z - ring.rz * Math.sin(t) }
  const length = Math.hypot(ring.rx * Math.sin(t), ring.rz * Math.cos(t))
  const f = { x: (-ring.rx * Math.sin(t)) / length, z: (-ring.rz * Math.cos(t)) / length }
  const out = { x: -f.z, z: f.x }
  const [back, side, up, inwards, height] = phone() ? [8.5, 3.2, 5.4, 3, 1.2] : [8, 4, 4.8, 2.5, 1.8]
  camera.position.set(at.x - f.x * back + out.x * side, up, at.z - f.z * back + out.z * side)
  controls.target.set(at.x + f.x * 5 - out.x * inwards, height, at.z + f.z * 5 - out.z * inwards)
  pilgrim.position.set(at.x, 0, at.z)
}
const towards = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, to.z - from.z)
const { spawn, zones } = place.map
const VIEWS: Record<string, () => void> = {
  gate: () => follow(spawn, spawn.heading),
  view: () => follow(zones.view!, Math.PI),
  start: () => follow({ x: 9.6, z: 11.6 }, towards({ x: 9.6, z: 11.6 }, { x: 2, z: 0 })),
  line: () => follow(zones.start!, towards(zones.start!, { x: 29, z: 34 })),
  maqam: () => follow(zones.maqam!, towards(zones.maqam!, { x: 0, z: 0 })),
  zamzam: () => follow({ x: 28, z: -4 }, towards({ x: 28, z: -4 }, { x: 34, z: -8 })),
  drink: () => follow(zones.zamzam!, towards(zones.zamzam!, { x: 34, z: -8 })),
  exit: () => follow({ x: 36, z: 0 }, Math.PI / 2),
  leave: () => follow({ x: 5, z: 32 }, 0),
  above: () => { camera.position.set(0, 118, 46); controls.target.set(0, 0, 2) },
  high: () => { camera.position.set(34, 34, 40); controls.target.set(0, 3, -4) },
  still: () => { camera.position.set(0, 34, 40); controls.target.set(0, 0, 2) },
}
function look(name: string): void {
  view = name
  pilgrim.visible = !['above', 'high', 'still'].includes(name)
  if (name.startsWith('ring')) tawaf(Number(name.split(':')[1] ?? 0))
  else if (name.startsWith('at')) {
    const [x, z, h] = name.split(':').slice(1).map(Number)
    follow({ x: x!, z: z! }, (h! * Math.PI) / 180)
  } else (VIEWS[name] ?? VIEWS.view!)()
  controls.update()
}

// --- Debug overlay: colliders red, zones green, ring blue, paths yellow --------------------------------
const overlay = new Group()
function lines(points: Vec2[], colour: string, y: number, closed: boolean): void {
  const at: Vector3[] = []
  points.forEach((p, i) => {
    const next = points[i + 1] ?? (closed ? points[0] : undefined)
    if (next) at.push(new Vector3(p.x, y, p.z), new Vector3(next.x, y, next.z))
  })
  overlay.add(new LineSegments(new BufferGeometry().setFromPoints(at), new LineBasicMaterial({ color: colour, depthTest: false })))
}
const round = (x: number, z: number, rx: number, rz = rx) =>
  Array.from({ length: 48 }, (_, i) => ({ x: x + rx * Math.cos((i / 48) * 6.2832), z: z + rz * Math.sin((i / 48) * 6.2832) }))
for (const c of place.map.colliders) {
  if (c.shape === 'circle') { lines(round(c.x, c.z, c.r), '#d62828', 0.3, true); continue }
  const cos = Math.cos(c.angle), sin = Math.sin(c.angle)
  lines([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => {
    const x = i! * c.halfX, z = j! * c.halfZ
    return { x: c.x + x * cos + z * sin, z: c.z - x * sin + z * cos }
  }), '#d62828', 0.3, true)
}
for (const z of Object.values(zones)) lines(round(z.x, z.z, z.r), '#0a8f4d', 0.2, true)
for (const p of Object.values(place.map.paths)) lines(p, '#d98e04', 0.25, false)
lines(round(ring.x, ring.z, ring.rx, ring.rz), '#1f5fd6', 0.2, true)
scene.add(overlay)

// --- Controls ------------------------------------------------------------------------------------------
const panel = document.querySelector('#panel')!, stats = document.querySelector('#stats')!
function button(text: string, pressed: () => boolean, act: () => void): void {
  const b = document.createElement('button')
  b.textContent = text
  b.addEventListener('click', () => { act(); refresh() })
  panel.append(b)
  buttons.push(() => b.setAttribute('aria-pressed', String(pressed())))
}
const buttons: (() => void)[] = []
const refresh = () => { overlay.visible = debug; for (const b of buttons) b() }
for (const t of TIMES) button(t, () => time === t, () => { time = t; rebuild() })
button('high quality', () => quality === 'high', () => { quality = quality === 'high' ? 'low' : 'high'; rebuild() })
button('zones and colliders', () => debug, () => { debug = !debug })
for (const name of [...Object.keys(VIEWS), 'ring:0', 'ring:0.12', 'ring:0.3', 'ring:0.5', 'ring:0.72', 'ring:0.92']) {
  button(name, () => view === name, () => look(name))
}

function size(): void {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.fov = phone() ? 68 : 50
  camera.updateProjectionMatrix()
}
addEventListener('resize', () => { size(); look(view) })
size(); light(); refresh(); look(view)

// For checks from the console.
Object.assign(window, {
  haram: {
    look, root: () => current.root, info: () => ({ ...renderer.info.render, ...renderer.info.memory }),
    /** Draw calls and triangles of the place alone, without the stand-in and the overlay. */
    measure() {
      const shown = [pilgrim.visible, overlay.visible]
      pilgrim.visible = overlay.visible = false
      renderer.render(scene, camera)
      const { calls, triangles } = renderer.info.render
      ;[pilgrim.visible, overlay.visible] = shown as [boolean, boolean]
      return { calls, triangles }
    },
    /** What stays on the graphics card after building and freeing the place `times` over. */
    leak(times = 3) {
      const before = { ...renderer.info.memory }
      for (let i = 0; i < times; i++) { rebuild(); renderer.render(scene, camera) }
      return { before, after: { ...renderer.info.memory } }
    },
  },
})
renderer.setAnimationLoop(() => {
  controls.update()
  current.update(1 / 60, { x: pilgrim.position.x, z: pilgrim.position.z })
  renderer.render(scene, camera)
  const { calls, triangles } = renderer.info.render
  stats.textContent = `${calls} draw calls, ${triangles.toLocaleString('en')} triangles`
})
