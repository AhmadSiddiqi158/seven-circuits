// Development only: a floor to try the engine and the characters on. Open dev/engine.html.
import { BoxGeometry, CircleGeometry, GridHelper, type InstancedMesh, Mesh, MeshLambertMaterial } from 'three'
import type { Collider, InputFrame, Outfit, PilgrimId, PlaceMap, Pose, Vec2 } from '../types.ts'
import { createCamera } from '../engine/camera.ts'
import { createInput } from '../engine/input/index.ts'
import { createLoop } from '../engine/loop.ts'
import { createGoal, createGroundPath, createStartLine } from '../engine/markers.ts'
import { lerp, lerpAngle } from '../engine/maths.ts'
import { createMover } from '../engine/movement.ts'
import { createRenderer, webglAvailable, type Time } from '../engine/renderer.ts'
import { ringForward, ringPoint } from '../engine/ring.ts'
import { createCrowd, type Crowd } from '../characters/crowd.ts'
import { createGuide } from '../characters/guide.ts'
import { createPilgrim } from '../characters/pilgrim.ts'
import { EXTRAS } from '../extras/spots.ts'
import { createExtras } from '../extras/view.ts'

const IDS: PilgrimId[] = ['tariq', 'nadia', 'sami', 'hana']
const OUTFITS: Outfit[] = ['everyday', 'ihram', 'ihramShoulder']
const POSES: Pose[] = ['stand', 'handsRaised', 'pray', 'bow', 'prostrate', 'sit', 'drink', 'pickUp', 'throw', 'point', 'sleep']
const TIMES: Time[] = ['day', 'dusk', 'night', 'dawn']
const query = new URLSearchParams(location.search)
const quality = (query.get('quality') ?? 'high') as 'auto' | 'low' | 'high'
const reducedMotion = query.has('calm')

const host = document.querySelector<HTMLElement>('#game')!
const panel = document.querySelector<HTMLElement>('#panel')!
if (!webglAvailable()) throw new Error('No WebGL 2')
const events: string[] = []
const view = createRenderer(host, {
  quality, onReduceCrowd: () => events.push('reduce crowd'),
  onContextLost: () => events.push('lost'), onContextRestored: () => events.push('restored'),
})
view.setTime('day')

// A block the size of the Kaaba stands at the centre of the ring, and two smaller ones to bump into.
const bounds: PlaceMap['bounds'] = { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }
const ring = { x: 0, z: -3.5, rx: 12, rz: 15 }
const boxes: [x: number, z: number, halfX: number, halfZ: number, angle: number, height: number][] = [
  [0, 0, 5.5, 6.5, 0, 13], [24, 26, 2, 1, 0.5, 6], [16, 29, 0.6, 3, 0, 6],
]
const colliders: Collider[] = boxes.map(([x, z, halfX, halfZ, angle]) => ({ shape: 'box', x, z, halfX, halfZ, angle }))
const floor = new Mesh(new CircleGeometry(90, 48).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0xdce5ea }))
floor.receiveShadow = true
const grid = new GridHelper(120, 60, 0xb9c6ce, 0xcdd7dd)
grid.position.y = 0.005
view.scene.add(floor, grid)
for (const [x, z, halfX, halfZ, angle, height] of boxes) {
  const box = new Mesh(new BoxGeometry(halfX * 2, height, halfZ * 2), new MeshLambertMaterial({ color: height > 10 ? 0x2a2a32 : 0xb9a892 }))
  box.position.set(x, height / 2, z)
  box.rotation.y = angle
  box.castShadow = box.receiveShadow = true
  view.scene.add(box)
}

const spawn = { x: 20, z: 20, heading: Math.PI }
const mover = createMover(spawn)
const camera = createCamera(view.camera, { reducedMotion })
camera.setColliders(colliders)
let id: PilgrimId = 'tariq', outfit: Outfit = 'everyday', pose: Pose = 'stand', time: Time = 'day'
let pilgrim = createPilgrim({ id, outfit, quality: quality === 'low' ? 'low' : 'high' })
view.scene.add(pilgrim.root)
const guide = createGuide({ quality: 'high' })
guide.root.position.set(17.5, 0, 18.5)
view.scene.add(guide.root)

const goal = createGoal({ reducedMotion })
goal.show({ x: 12, z: 18 }, { radius: 1.2, pin: true })
const path = createGroundPath({ reducedMotion })
path.set([spawn, { x: 12, z: 18 }, { x: 8, z: 12 }])
const line = createStartLine({ x: 5.7, z: 6.7 }, { x: 14, z: 16.5 })
view.scene.add(goal.root, path.root, line.root)

// ?met=everyday or ?met=ihram: the people to meet, in a row in front of the pilgrim, with both kinds of ring.
const extras = createExtras({ quality: 'high', calm: reducedMotion, colors: 'day' })
if (query.has('met')) {
  const row = ['P1', 'P2', 'P3', 'L1', 'L2'].map((id, i) => ({ ...EXTRAS.find((e) => e.id === id)!, x: 22 - i * 1.7, z: 17 }))
  extras.show(row, true, query.get('met') as Outfit, (id) => id === 'L2')
  view.scene.add(extras.root)
}

let crowd: Crowd | null = null
const setCrowd = (count: number): void => {
  crowd?.dispose()
  crowd = count ? createCrowd({ count, seed: 3, layout: { kind: 'ring', ring, inner: 1, outer: 2 } }) : null
  if (crowd) view.scene.add(crowd.root)
}
setCrowd(Number(query.get('crowd') ?? 0))

let tawaf = false, forced: InputFrame | null = null
const input = createInput({
  surface: view.canvas, host, pickGround: view.pickGround,
  onRecentre() { camera.recentre(); mover.walkTo(null) },
  onZoom: camera.zoom,
})
/** A fixed view of the pilgrim for looking closely: angle from the front in degrees, distance, height. */
let close: { angle: number; far: number; high: number; at: number; ahead?: number } | null = null

const walker = () => ({ pos: mover.pos, heading: mover.heading, speed: mover.speed, auto: mover.target !== null })
camera.snap(walker())

let frames = 0, clock = 0
const loop = createLoop({
  update(dt) {
    const frame = forced ?? input.read()
    camera.turn(frame.look)
    if (frame.act) setPose(POSES[(POSES.indexOf(pose) + 1) % POSES.length]!)
    const ended = mover.update(dt, frame, tawaf ? ringForward(mover.pos, ring) : camera.moveYaw, { colliders, bounds, ...(tawaf && { ring }) })
    if (ended) events.push(ended)
    if (tawaf) camera.setTravel(ringForward(mover.pos, ring))
    pilgrim.setSpeed(mover.speed)
    pilgrim.update(dt)
    guide.update(dt)
    extras.update(dt, mover.pos)
    crowd?.update(dt, mover.pos, mover.heading)
    goal.update(dt)
    path.update(dt, mover.pos)
  },
  render(alpha, dt) {
    const pos: Vec2 = { x: lerp(mover.previous.x, mover.pos.x, alpha), z: lerp(mover.previous.z, mover.pos.z, alpha) }
    pilgrim.root.position.set(pos.x, 0, pos.z)
    pilgrim.root.rotation.y = lerpAngle(mover.previousHeading, mover.heading, alpha)
    camera.update(dt, { ...walker(), pos })
    if (close) {
      const a = mover.heading + (close.angle * Math.PI) / 180
      view.camera.fov = 30
      view.camera.updateProjectionMatrix()
      const x = pos.x + Math.sin(mover.heading) * (close.ahead ?? 0), z = pos.z + Math.cos(mover.heading) * (close.ahead ?? 0)
      view.camera.position.set(x + Math.sin(a) * close.far, close.high, z + Math.cos(a) * close.far)
      view.camera.lookAt(x, close.at, z)
    }
    view.render(pos, dt)
    frames++
    clock += dt
    if (clock > 0.5) {
      const i = view.info()
      info.textContent = `${Math.round(frames / clock)} fps, ${i.calls} calls, ${i.triangles} triangles, ratio ${i.pixelRatio.toFixed(2)}`
      frames = clock = 0
    }
  },
})

const setPilgrim = (next: PilgrimId): void => {
  pilgrim.dispose()
  pilgrim = createPilgrim({ id: (id = next), outfit, quality: quality === 'low' ? 'low' : 'high' })
  pilgrim.setPose(pose)
  view.scene.add(pilgrim.root)
}
const setOutfit = (next: Outfit): void => pilgrim.setOutfit((outfit = next))
const setPose = (next: Pose): void => pilgrim.setPose((pose = next))
const setTime = (next: Time): void => view.setTime((time = next))
const setTawaf = (on: boolean): void => {
  tawaf = on
  if (on) mover.teleport(ringPoint(-0.95, ring), ringForward(ringPoint(-0.95, ring), ring))
  camera.setTravel(on ? ringForward(mover.pos, ring) : null)
  camera.snap(walker())
  path.set(on ? Array.from({ length: 72 }, (_, i) => ringPoint((i / 72) * Math.PI * 2, ring)) : [spawn, { x: 12, z: 18 }, { x: 8, z: 12 }], on)
}
let still = false
const setStill = (on: boolean): void => {
  still = on
  camera.setStill(on ? { minX: -26, maxX: 26, minZ: -30, maxZ: 26 } : null)
}

const after = <T,>(list: readonly T[], now: T): T => list[(list.indexOf(now) + 1) % list.length]!
const button = (label: () => string, press: () => void): void => {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label()
  b.addEventListener('click', () => {
    press()
    b.textContent = label()
  })
  panel.append(b)
}
button(() => id, () => setPilgrim(after(IDS, id)))
button(() => outfit, () => setOutfit(after(OUTFITS, outfit)))
button(() => `pose: ${pose}`, () => setPose(after(POSES, pose)))
button(() => time, () => setTime(after(TIMES, time)))
button(() => (tawaf ? 'ring control' : 'free walk'), () => setTawaf(!tawaf))
button(() => (still ? 'still view' : 'follow view'), () => setStill(!still))
button(() => 'crowd', () => setCrowd(crowd ? 0 : 120))
const info = document.createElement('output')
info.id = 'info'
panel.append(info)

const demo = {
  setPilgrim, setOutfit, setPose, setTime, setTawaf, setStill, setCrowd, events, guide, mover, camera, view,
  crowd: () => crowd,
  close(next: typeof close) { close = next },
  input(next: Partial<InputFrame> | null) {
    forced = next && { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, act: false, ...next }
  },
  /** Several views of one frame side by side, for judging the characters: angles in degrees from the front. */
  sheet(angles: number[], far = 5, high = 1.4, at = 0.9, ahead = 0) {
    document.querySelector('#sheet')?.remove()
    const sheet = document.createElement('div')
    sheet.id = 'sheet'
    sheet.style.cssText = 'position:fixed;inset:0;display:flex;background:#dce5ea'
    const { width, height } = view.canvas
    const kept = close
    for (const angle of angles) {
      close = { angle, far, high, at, ahead }
      loop.step(0)
      const part = document.createElement('canvas')
      const w = Math.min(width, (height * innerWidth) / innerHeight / angles.length)
      part.width = w
      part.height = height
      part.style.cssText = `width:${100 / angles.length}%;height:100%`
      part.getContext('2d')!.drawImage(view.canvas, (width - w) / 2, 0, w, height, 0, 0, w, height)
      sheet.append(part)
    }
    close = kept
    document.body.append(sheet)
  },
  pause: () => loop.pause(), resume: () => loop.resume(), step: (ms: number) => loop.step(ms),
  teleport(x: number, z: number, heading = 0) {
    mover.teleport({ x, z }, heading)
    camera.snap(walker())
  },
  state: () => ({
    id, outfit, pose: pilgrim.pose, time, pos: mover.pos, heading: mover.heading, speed: mover.speed,
    pilgrimTriangles: pilgrim.triangles, guideTriangles: guide.triangles, ...view.info(),
    crowd: crowd?.root.children.map((m) => [(m as InstancedMesh).count, (m as InstancedMesh).geometry.getIndex()!.count / 3]),
  }),
}
export type Demo = typeof demo
Object.assign(window, { __demo: demo })
loop.start()
