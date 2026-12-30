import { Batch } from '../../kit'
import { buildMainGate } from './gates'
import { Nets } from './nets'
import { buildOsmCampusShells } from './osmCampus'
import { buildOsmRoads } from './osmRoads'
import { buildHedges } from './planting'
import { buildRamps } from './ramps'
import { buildShells, buildSurroundings } from './shells'
import { buildSignFrames } from './Signs'
import { buildStructures } from './structures'
import { buildCourts, buildEdges, siteGround } from './surface'
import { buildClockTower } from './tower'
import { buildWalls } from './walls'

/** Fixed real-OSM SSN + SNU campus grounds: roads, lakes, 38 extruded OSM buildings, gate, tower, sports, and OMR skyline. */
export function buildSite(): { campus: Batch; beyond: Batch; nets: Nets } {
  const campus = new Batch()
  const beyond = new Batch()
  const nets = new Nets()
  buildEdges(campus, siteGround().borders)
  buildOsmRoads(campus)
  buildCourts(campus)
  buildWalls(campus)
  buildMainGate(campus)
  buildClockTower(campus)
  buildOsmCampusShells(campus)
  buildStructures(campus, nets)
  buildRamps(campus)
  buildSignFrames(campus)
  buildHedges(campus)
  buildShells(campus)
  buildSurroundings(beyond)
  return { campus, beyond, nets }
}
