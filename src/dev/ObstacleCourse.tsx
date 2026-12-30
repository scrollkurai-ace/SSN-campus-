import { useMemo } from 'react'
import { Batch, BatchMesh, Door, Signboard, ceilingBaffles, column, doorLeaf, ground, putProp, railing, slab, stairs, wall } from '../kit'
import { Bicycle, sitAt, useInteractable } from '../player'
import { useZone } from '../stage'
import type { P3 } from '../types'

/** South doorstep of the building; everything below is measured from here. */
const AT: P3 = [-25, 0, 0]
const HALF = 6
const DEPTH = 22
const FLOOR = 0.1
const DECK = 3.5
const T = 0.25
const CEILING = DECK - T
const RAMP = 14
const CREAM = '#ede6d8'
const BENCH: P3 = [AT[0] + HALF + RAMP + 1.6, 0, AT[2] - 8.5]

const world = (x: number, y: number, z: number): P3 => [AT[0] + x, AT[1] + y, AT[2] + z]

function build(b: Batch) {
  ground(b, 'court', [[-7, 14], [7, 14], [7, 0], [-7, 0]], { y: 0 })
  ground(b, 'approach', [[7, -2], [HALF + RAMP + 4, -2], [HALF + RAMP + 4, -11], [7, -11]], { y: 0 })
  slab(b, { x: [-HALF, HALF], z: [-7, 0], y: FLOOR, material: 'messFloor' })
  slab(b, { x: [-HALF, HALF], z: [-DEPTH, -7], y: FLOOR })

  const shell = { y: FLOOR, height: CEILING - FLOOR, thickness: T, material: 'brick', inner: 'plaster', innerColor: CREAM } as const
  const pane = (at: number) => ({ at, width: 2.2, height: 1.6, sill: 0.9 })
  const front = wall(b, { ...shell, from: [-HALF, 0], to: [HALF, 0], openings: [pane(2.4), { at: HALF, width: 1.8, height: 2.3 }, pane(9.6)] })
  const side = wall(b, { ...shell, from: [HALF, 0], to: [HALF, -DEPTH], openings: [pane(3.5), { at: 17, width: 1.2, height: 2.2 }] })
  wall(b, { ...shell, from: [HALF, -DEPTH], to: [-HALF, -DEPTH], openings: [pane(9.5)] })
  wall(b, { ...shell, from: [-HALF, -DEPTH], to: [-HALF, 0], openings: [pane(4), { at: 18.5, width: 2.2, height: 2, sill: 0.5, fill: 'jali' }] })

  // A lobby, a 1.7 m corridor between two closed rooms, then the stair hall.
  const inside = { y: FLOOR, height: CEILING - FLOOR, thickness: 0.12, color: CREAM }
  for (const z of [-7, -14]) wall(b, { ...inside, from: [-HALF, z], to: [HALF, z], openings: [{ at: HALF, width: 1.7, height: 2.5, fill: 'open' }] })
  for (const x of [-0.91, 0.91]) wall(b, { ...inside, from: [x, -14], to: [x, -7] })
  b.at([0.85, FLOOR, -10.5], -Math.PI / 2, () => doorLeaf(b, [0, 0, 0.03]))
  b.at([-0.85, FLOOR, -10.5], Math.PI / 2, () => doorLeaf(b, [0, 0, 0.03]))
  for (const z of [-8.5, -12.5]) putProp(b, 'panelLight', [0, CEILING, z])

  ceilingBaffles(b, [0, CEILING, -3.5], 11, 6)
  for (const x of [-3, 3]) {
    putProp(b, 'ceilingFan', [x, CEILING, -3.5])
    putProp(b, 'messTable', [x, FLOOR, -4.2])
    for (const [dx, dz, r] of [[-0.45, -0.75, Math.PI], [0.45, -0.75, Math.PI], [-0.45, 0.75, 0], [0.45, 0.75, 0]]) {
      putProp(b, 'messChair', [x + dx, FLOOR, -4.2 + dz], r, { color: x * dx > 0 ? '#d3202b' : '#f2701d' })
    }
  }
  for (const x of [-4, 4]) putProp(b, 'tubeLight', [x, CEILING, -17])
  putProp(b, 'planter', [-5.2, FLOOR, -15])
  putProp(b, 'sofa', [-3.4, FLOOR, -14.7], Math.PI)

  stairs(b, { p: [2.5, FLOOR, -20.95], ry: Math.PI / 2, width: 1.7, rise: DECK - FLOOR, rails: 'left', rail: { handrail: '#c02a2e' } })
  const out = T / 2 + 0.05
  slab(b, { x: [-HALF - out, HALF + out], z: [-DEPTH - out, out], y: DECK, thickness: T, material: 'concrete', underColor: CREAM, holes: [{ x: -0.75, z: -20.95, w: 5.5, d: 1.8 }] })
  railing(b, [[-3.5, DECK, -19.98], [2.07, DECK, -19.98], [2.07, DECK, -DEPTH]])

  // Roof edge, open where the ramp starts.
  const edge = HALF + 0.05
  railing(b, [[edge, DECK, -6], [edge, DECK, -DEPTH], [-edge, DECK, -DEPTH], [-edge, DECK, 0], [edge, DECK, 0], [edge, DECK, -4]])
  const x0 = HALF + out, slope = Math.atan2(DECK, RAMP), length = Math.hypot(DECK, RAMP)
  b.box('concrete', [x0 + RAMP / 2 - Math.sin(slope) * 0.1, DECK / 2 - Math.cos(slope) * 0.1, -5], [length, 0.2, 2], { rot: [0, 0, -slope], collide: true })
  for (const z of [-4.05, -5.95]) railing(b, [[x0, DECK, z], [x0 + RAMP, 0, z]], { style: 'cable' })
  for (const k of [0.25, 0.5]) for (const z of [-4.2, -5.8]) column(b, [x0 + RAMP * k, 0, z], DECK * (1 - k) - 0.15, 0.25)

  putProp(b, 'bench', [BENCH[0] - AT[0], 0, BENCH[2]], Math.PI)
  putProp(b, 'dustbin', [BENCH[0] - AT[0] - 1.4, 0, BENCH[2]])
  for (const x of [-6, 6]) putProp(b, 'lampPost', [x, 0, 8], x > 0 ? Math.PI / 2 : -Math.PI / 2)
  return { front, side }
}

/** Automatic door, 1.7 m corridor, full-height stair, roof deck, ramp, bench and bicycle, in that order. */
export default function ObstacleCourse() {
  const { batch, doors } = useMemo(() => {
    const batch = new Batch()
    const { front, side } = build(batch)
    return { batch, doors: { front: front.openings[1], side: side.openings[1], sideRy: side.ry } }
  }, [])

  useZone({ min: world(-HALF, 0, -DEPTH), max: world(HALF, CEILING, 0) })
  useInteractable({
    id: 'course:bench', position: BENCH, radius: 1.6, label: 'Sit on the bench',
    onInteract: () => sitAt([BENCH[0], 0.46, BENCH[2] + 0.06], Math.PI),
  })
  return (
    <>
      <BatchMesh batch={batch} position={AT} />
      <Door p={world(...doors.front.p)} width={doors.front.width} height={doors.front.height} />
      <Door p={world(...doors.side.p)} ry={doors.sideRy} width={doors.side.width} height={doors.side.height} motion="swing" look="wood" />
      <Signboard position={world(3.4, 0, 1.4)} mount="posts" width={2.2} height={0.9} lines={['Obstacle course', 'door, corridor, stairs, ramp, bench']} subScale={0.42} />
      <Bicycle id="course" position={world(HALF + RAMP - 1, 0, -9)} heading={-Math.PI / 2} />
    </>
  )
}
