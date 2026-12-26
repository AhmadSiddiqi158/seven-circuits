// The jamarat as a 3D place: a wide walkway with three plain stone walls in low oval basins.
import type { Place, PlaceModule, PlaceOptions } from '../../types.ts'
import { cutOut } from '../shared/cut-out.ts'
import { finishScenery, startScenery } from '../shared/scenery.ts'
import { addTentCity } from '../shared/tents.ts'
import { addValley } from '../shared/valley.ts'
import { map } from './map.ts'
import { addPillars } from './pillars.ts'
import { addSails, addSigns } from './overhead.ts'
import { addDuaPlaces, addWalkway } from './walkway.ts'

const NEVER_IN_THE_WAY = new Set(['ground', 'paving', 'mats-and-road', 'hills-and-camps', 'contact-shade', 'lamp-light'])

function create(options: PlaceOptions): Place {
  const scenery = startScenery('jamarat', options)
  addWalkway(scenery)
  addDuaPlaces(scenery)
  const clearWalls = addPillars(scenery, options.reducedMotion)
  addSails(scenery)
  addSigns(scenery)
  addValley(scenery.far, scenery.fine, { x: 104, z: 190 })
  addTentCity(scenery, (x, z) => Math.abs(x) > 27 && (x / 102) ** 2 + (z / 176) ** 2 < 1, { x: 106, minZ: -182, maxZ: 182 })
  finishScenery(scenery)
  const open = cutOut(scenery.root, (name) => !NEVER_IN_THE_WAY.has(name) && !name.startsWith('pillar'))
  return {
    // Whatever comes between the camera and the pilgrim turns clear, so nothing needs to push the camera about.
    map, root: scenery.root, tall: [],
    update(dt, player) {
      clearWalls(dt, player)
      open(player)
    },
    dispose: () => scenery.kit.dispose(),
  }
}

export const place: PlaceModule = { map, create }
