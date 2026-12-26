import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { castSegment, overlaps } from '../src/engine/collision.ts'
import { findRoute } from '../src/journey/route.ts'
import { PLANS } from '../src/journey/plans.ts'
import { basinSpot, pebbleHeight } from '../src/thrown.ts'
import { BASIN } from '../src/world/jamarat/map.ts'
import type { PlaceId, PlaceMap } from '../src/types.ts'

const ids: PlaceId[] = ['miqat', 'lodging', 'haram', 'masaa', 'mina', 'arafat', 'muzdalifah', 'jamarat']
const file = (id: PlaceId) => new URL(`../src/world/${id}/map.ts`, import.meta.url)
const maps = new Map<PlaceId, PlaceMap>()
for (const id of ids) if (existsSync(file(id))) maps.set(id, (await import(file(id).href)).map)

test('every zone the plans use exists', () => {
  for (const plan of Object.values(PLANS)) for (const act of plan.acts) {
    const map = maps.get(act.place)
    if (!map) continue
    const need = act.rite.kind === 'visit' ? act.rite.spots.map((s) => s.zone)
      : act.rite.kind === 'legs' ? [act.rite.from, act.rite.to, 'green']
      : act.rite.kind === 'throws' ? act.rite.order.flatMap((p) => (p.duaAfter ? [p.pillar, `${p.pillar}Dua`] : [p.pillar]))
      : act.rite.kind === 'collect' ? ['pebbles', 'pebble7'] : ['start']
    for (const zone of need) assert.ok(map.zones[zone], `${plan.stepId}/${act.id} needs ${zone} in ${act.place}`)
  }
})

for (const [id, map] of maps) {
  test(`${id}: every goal can be reached on foot from every start`, () => {
    const starts = [map.spawn, ...Object.values(map.spawns ?? {})]
    for (const s of starts) assert.ok(!overlaps(s, 0.4, map.colliders), 'start is inside something')
    for (const from of starts) for (const [name, zone] of Object.entries(map.zones)) {
      if (map.pillars?.[name]) continue
      assert.ok(zone.x > map.bounds.minX && zone.x < map.bounds.maxX && zone.z > map.bounds.minZ && zone.z < map.bounds.maxZ, `${name} is out of bounds`)
      const route = findRoute(map, from, zone)
      const last = route.at(-1)!
      assert.ok(Math.hypot(last.x - zone.x, last.z - zone.z) <= zone.r)
      if (name.startsWith('stone')) continue
      for (let i = 1; i < route.length; i++) assert.ok(castSegment(route[i - 1]!, route[i]!, map.colliders, 0.3) >= 1, `way to ${name} is blocked`)
    }
  })
}

test('every pebble clears the rim and lands in the basin, in front of the pillar', () => {
  const map = maps.get('jamarat')!
  for (const [name, pillar] of Object.entries(map.pillars!)) {
    const reach = pillar.length / 2 + BASIN.end - BASIN.side
    const fromMiddle = (p: { x: number; z: number }) => Math.hypot(p.x - pillar.x, p.z - Math.min(pillar.z + reach, Math.max(pillar.z - reach, p.z)))
    for (let a = 0; a < 360; a += 15) for (const away of [3, 5, 9, pillar.length / 2 + 6]) {
      const from = { x: pillar.x + away * Math.sin(a * Math.PI / 180), z: pillar.z + away * Math.cos(a * Math.PI / 180) }
      if (overlaps(from, 0.4, map.colliders)) continue
      const to = basinSpot(pillar, from), far = Math.hypot(to.x - from.x, to.z - from.z), where = `${name} from ${a} degrees, ${away} m`
      assert.ok(fromMiddle(to) > 0.7 && fromMiddle(to) < BASIN.side - 0.5, where)
      for (let t = 0; t <= 1; t += 0.01) {
        const p = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t }
        assert.ok(fromMiddle(p) > 0.66, `${where}: through the wall`)
        if (fromMiddle(p) > BASIN.side - 0.4 && fromMiddle(p) < BASIN.side) assert.ok(pebbleHeight(t, far) > 1, `${where}: hits the rim`)
      }
    }
  }
})
