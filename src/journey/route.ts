// Finds a walkable way to the goal, for the guide arrows and "Walk with the group". Pure.
import { castSegment, overlaps } from '../engine/collision.ts'
import type { PlaceMap, Vec2 } from '../types.ts'

const CELL = 1
const ROOM = 0.6                                                    // keeps the path off the walls

type Grid = { width: number; depth: number; open: Uint8Array; at(i: number): Vec2; index(p: Vec2): number }
const grids = new WeakMap<PlaceMap, Grid>()

function gridFor(map: PlaceMap): Grid {
  const known = grids.get(map)
  if (known) return known
  const { minX, maxX, minZ, maxZ } = map.bounds
  const width = Math.max(1, Math.floor((maxX - minX) / CELL)), depth = Math.max(1, Math.floor((maxZ - minZ) / CELL))
  const at = (i: number): Vec2 => ({ x: minX + ((i % width) + 0.5) * CELL, z: minZ + (Math.floor(i / width) + 0.5) * CELL })
  const inside = (v: number, n: number): number => Math.min(n - 1, Math.max(0, Math.floor(v)))
  const open = Uint8Array.from({ length: width * depth }, (_, i) => (overlaps(at(i), ROOM, map.colliders) ? 0 : 1))
  const grid: Grid = { width, depth, open, at, index: (p) => inside((p.z - minZ) / CELL, depth) * width + inside((p.x - minX) / CELL, width) }
  grids.set(map, grid)
  return grid
}

const clear = (map: PlaceMap, a: Vec2, b: Vec2): boolean => castSegment(a, b, map.colliders, 0.45) >= 1

/** Points from `from` to `to`, starting with `from`. A straight line when nothing is in the way or no way exists. */
export function findRoute(map: PlaceMap, from: Vec2, to: Vec2): Vec2[] {
  if (clear(map, from, to)) return [from, to]
  const grid = gridFor(map)
  const nearestOpen = (p: Vec2): number => {
    const i = grid.index(p)
    if (grid.open[i]) return i
    let best = i, gap = Infinity
    for (let j = 0; j < grid.open.length; j++) {
      if (!grid.open[j]) continue
      const c = grid.at(j), d = Math.hypot(c.x - p.x, c.z - p.z)
      if (d < gap) { gap = d; best = j }
    }
    return best
  }
  const start = nearestOpen(from), goal = nearestOpen(to)
  const cost = new Float64Array(grid.open.length).fill(Infinity)
  const cameFrom = new Int32Array(grid.open.length).fill(-1)
  const closed = new Uint8Array(grid.open.length)
  const end = grid.at(goal)
  const queue: { i: number; f: number }[] = [{ i: start, f: 0 }]
  cost[start] = 0
  while (queue.length) {
    let low = 0
    for (let q = 1; q < queue.length; q++) if (queue[q]!.f < queue[low]!.f) low = q
    const { i } = queue[low]!
    queue[low] = queue[queue.length - 1]!
    queue.pop()
    if (i === goal) break
    if (closed[i]) continue
    closed[i] = 1
    const cx = i % grid.width, cz = Math.floor(i / grid.width)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = cx + dx, nz = cz + dz, n = nz * grid.width + nx
      if ((!dx && !dz) || nx < 0 || nz < 0 || nx >= grid.width || nz >= grid.depth || !grid.open[n] || closed[n]) continue
      if (dx && dz && (!grid.open[cz * grid.width + nx] || !grid.open[nz * grid.width + cx])) continue // no cutting corners
      const next = cost[i]! + Math.hypot(dx, dz)
      if (next >= cost[n]!) continue
      cost[n] = next
      cameFrom[n] = i
      const p = grid.at(n)
      queue.push({ i: n, f: next + Math.hypot(p.x - end.x, p.z - end.z) })
    }
  }
  if (cameFrom[goal] === -1) return [from, to]
  const cells: Vec2[] = [to]
  for (let i = goal; i !== -1; i = cameFrom[i]!) cells.push(grid.at(i))
  cells.push(from)
  cells.reverse()
  // Pull the path tight: from each point, go straight to the furthest one in sight.
  const path = [cells[0]!]
  for (let i = 0; i < cells.length - 1;) {
    let j = cells.length - 1
    while (j > i + 1 && !clear(map, cells[i]!, cells[j]!)) j--
    path.push(cells[j]!)
    i = j
  }
  return path
}
