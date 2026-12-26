// Mina as a 3D place: white tents between brown hills, the family's own tent, and two small service rooms.
import type { Place, PlaceModule, PlaceOptions } from '../../types.ts'
import { cutOut } from '../shared/cut-out.ts'
import { addHalos } from '../shared/outdoors.ts'
import { finishScenery, startScenery } from '../shared/scenery.ts'
import { addTentCity } from '../shared/tents.ts'
import { addValley } from '../shared/valley.ts'
import { addFamilyTent, addNeighbours } from './camp.ts'
import { addGround, addSurroundings } from './grounds.ts'
import { LAMPS, TENTS, map } from './map.ts'
import { addHairRoom, addOffice, addRoomSigns } from './rooms.ts'

/** Flat on the ground or far away, so never in the way. */
const OPEN_GROUND = new Set(['ground', 'paving', 'mats-and-road', 'hills-and-camps', 'contact-shade', 'lamp-light'])

function create(options: PlaceOptions): Place {
  const scenery = startScenery('mina', options)
  addGround(scenery)
  addSurroundings(scenery)
  addValley(scenery.far, scenery.fine, { x: 108, z: 168 })
  addTentCity(scenery, (x, z) => {
    const inside = Math.abs(x) < 34 && z > -28 && z < 48         // the map itself, and the road round it
    return !inside && (x / 110) ** 2 + ((z + 8) / 150) ** 2 < 1
  }, { x: 112, minZ: -168, maxZ: 112 })
  addNeighbours(scenery)
  const family = addFamilyTent(scenery, options.reducedMotion)
  addOffice(scenery)
  addHairRoom(scenery)
  addRoomSigns(scenery)
  finishScenery(scenery)
  if (scenery.hour.lamps > 0.6) {
    addHalos(scenery.kit, [...LAMPS.map((l) => ({ ...l, y: 6.6 })), ...TENTS.map((t) => ({ x: t.x + 1.05, y: 1.72, z: t.z + 2.25 }))], 3.4, '#ffb765', 0.55)
  }
  const open = cutOut(scenery.root, (name) => !OPEN_GROUND.has(name))
  return {
    // Nothing here is as high as the camera. What comes between it and the pilgrim opens up instead.
    map, root: scenery.root, tall: [],
    update(dt, player) {
      family.update(dt, player)
      open(player)
    },
    dispose: () => scenery.kit.dispose(),
  }
}

export const place: PlaceModule = { map, create }
