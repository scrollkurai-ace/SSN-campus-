/**
 * Every kit part laid out for inspection. Render inside <Canvas> and <Physics>:
 * rows run along x; z = 0 materials, z = -14 parts, z = -34 props, z = -62 academic facade, z = -110 hostel.
 */
import { useMemo } from 'react'
import {
  Batch, BatchMesh, COURTS, Door, Flagpole, KitBatch, MATERIAL_KEYS, PROP_KINDS, Props, Signboard, ceilingBaffles, column, court, curvedStairs, doorLeaf, facade, ground,
  hedge, hostelFacade, matInfo, placeFacade, propBatch, railing, roadStrip, slab, stairs, stairwell, wall,
  type CourtKind, type PropKind,
} from './index'
import type { P2, P3 } from '../types'

const HANGING = new Set<PropKind>(['ceilingFan', 'tubeLight', 'panelLight', 'pendantDisc'])
const FLAT = MATERIAL_KEYS.filter((k) => ['metric', 'pane'].includes(matInfo(k).uv) || ['paint', 'plastic', 'gloss', 'steel', 'chrome', 'light', 'lampGlow', 'clearGlass', 'line'].includes(k))

function materials(b: Batch) {
  FLAT.forEach((k, i) => {
    const x = (i % 18) * 3.2, z = Math.floor(i / 18) * 5
    b.at([x, 0, z], 0, () => {
      if (k === 'jali') b.jali([0, 1.3, 0], 2.6, 2.6)
      else if (k === 'glass' || k === 'clearGlass') b.pane(k, [0, 1.3, 0], 2.6, 2.6)
      else b.box(k, [0, 1.3, 0], [2.6, 2.6, 0.4])
      b.box('concrete', [0, -0.05, 0.6], [3, 0.1, 2.4])
    })
  })
}

function parts(b: Batch) {
  b.at([0, 0, 0], 0, () => {
    slab(b, { x: [0, 8], z: [-6, 0], y: 0, material: 'granite' })
    wall(b, {
      from: [0, 0], to: [8, 0], height: 3.4, material: 'brick', inner: 'plaster', innerColor: '#ede6d8', thickness: 0.25,
      openings: [{ at: 1.4, width: 1.4, height: 1.5, sill: 0.9 }, { at: 3.6, width: 1.2, height: 2.2 }, { at: 6, width: 2, height: 2.4, sill: 0.5, fill: 'jali' }],
    })
    wall(b, { from: [8, 0], to: [8, -6], height: 3.4, color: '#ede6d8', openings: [{ at: 3, width: 2.4, height: 2.3 }] })
    wall(b, { from: [0, -6], to: [0, 0], height: 3.4, color: '#ede6d8', openings: [{ at: 3, width: 1.6, height: 2.2, fill: 'open' }] })
    b.at([8, 0, -3], Math.PI / 2, () => doorLeaf(b, [-1.9, 0, 0.13]))
  })
  b.at([12, 0, 0], 0, () => {
    stairs(b, { p: [0, 0, 0], width: 1.8, rise: 1.7, rail: { handrail: '#c02a2e' } })
    stairs(b, { p: [3.5, 0, 0], width: 3, rise: 0.6, material: 'stone' })
    railing(b, [[6, 0, 0], [9, 0, 0], [9, 0, -2]])
    railing(b, [[6, 0, -3], [9, 0, -3]], { style: 'glass' })
    railing(b, [[6, 0, -4.5], [9, 0, -4.5]], { style: 'cable' })
    column(b, [10.5, 0, 0], 3.4)
    column(b, [10.5, 0, -2], 3.4, 0.5, { shape: 'round', material: 'plaster' })
  })
  b.at([28, 0, 0], 0, () => {
    const s = stairwell(b, { p: [0, 0, 0], floorHeight: 3.4, floors: 2, rail: { handrail: '#c02a2e' } })
    for (const y of [3.4, 6.8]) slab(b, { x: [-3, 3], z: [-6.6, 2], y, holes: [{ x: 0, z: s.centre[2], w: s.width, d: s.depth }] })
  })
  b.at([40, 0, -3], 0, () => {
    curvedStairs(b, { centre: [0, 0, 0], radius: 2.6, width: 1.3, rise: 3.6, start: -0.4, sweep: 2.9, rodsTo: 3.6 })
    slab(b, { x: [-5, 5], z: [-4.5, 4.5], y: 3.85, holes: [{ x: 0, z: 0.4, rx: 4.1, rz: 3.6 }], material: 'marble' })
  })
  b.at([50, 0, 0], 0, () => {
    for (const x of [0, 6]) for (const z of [0, -5]) column(b, [x, 0, z], 3.8, 0.3, { material: 'steel' })
    ceilingBaffles(b, [3, 3.8, -2.5], 6, 5)
  })
}

const COURT_KINDS = Object.keys(COURTS) as CourtKind[]
function outdoors(b: Batch) {
  ground(b, 'grass', [[-50, 40], [140, 40], [140, -150], [-50, -150]], { y: -0.02 })
  b.collider([45, -0.52, -55], [190, 1, 190])
  roadStrip(b, 'road', [[-10, 14], [40, 14], [60, 8], [90, 8]], 6, { kerb: true })
  roadStrip(b, 'approach', [[70, -20], [70, -50]], 8)
  ground(b, 'court', [[80, -20], [100, -20], [100, -40], [80, -40]], { y: 0.02, holes: [[[88, -28], [92, -28], [90, -33]]] })
  hedge(b, [[64, 0], [74, 0], [78, -4]] as P2[])
  hedge(b, [[64, 3], [74, 3]] as P2[], { flowers: '#f2c521', height: 1.2 })
  let x = 0
  for (const k of COURT_KINDS.slice(0, 4)) {
    const s = court(b, k, [x + (COURTS[k].l + 11) / 2 - 10, 0, -138])
    x += s.length + 2
  }
  b.at([110, 1.2, -30], 0, () => b.box('water', [0, 0, 0], [12, 0.05, 20]))
}

/** The kit's inspection scene. */
export default function Gallery() {
  const shell = useMemo(() => {
    const batch = new Batch()
    const front = placeFacade(batch, { from: [0, -66], to: [30, -66] }, (length) =>
      facade(batch, { length, floors: 3, doors: [{ x: 15 }], roofFrame: { from: 0, to: 3, jali: true } }))
    placeFacade(batch, { from: [36, -66], to: [66, -66] }, (length) =>
      facade(batch, { length, floors: 4, base: { kind: 'open', height: 5 }, stoneBands: [0], roofFrame: { height: 4 } }))
    const hostel = placeFacade(batch, { from: [0, -110], to: [70, -110] }, (length) => hostelFacade(batch, { length, doors: [{ x: length / 2 }] }))
    return { batch, doors: [...front.worldDoors, ...hostel.worldDoors] }
  }, [])
  const props = useMemo(() => PROP_KINDS.map((kind, i) => {
    const x = (i % 14) * 4.6, z = -34 - Math.floor(i / 14) * 7
    return { kind, items: [{ p: [x, HANGING.has(kind) ? 2.6 : 0, z] as P3 }, { p: [x + 2, HANGING.has(kind) ? 2.6 : 0, z - 1.6] as P3, r: 2.2, color: kind === 'messChair' ? '#f2701d' : undefined }] }
  }), [])
  return (
    <>
      <KitBatch build={outdoors} />
      <KitBatch build={materials} position={[0, 0, 0]} />
      <KitBatch build={parts} position={[0, 0, -14]} />
      <Door p={[3.6, 0, -14]} />
      <Door p={[8, 0, -17]} ry={Math.PI / 2} width={2.4} height={2.3} motion="swing" look="wood" />
      {props.map((p) => <Props key={p.kind} {...p} />)}
      <BatchMesh batch={shell.batch} />
      {shell.doors.map((d, i) => <Door key={i} {...d} />)}
      <Flagpole position={[74, 0, -58]} />
      <Signboard position={[52, 0, -11]} mount="posts" width={2.4} height={1.1} lines={['Kit gallery', 'every part, once']} arrow="right" align="left" />
      <Signboard position={[56, 0, -11]} mount="totem" width={0.9} height={2.4} lines={['व्यक्ति', 'विचार', 'व्यवस्था']} subScale={1} />
    </>
  )
}

/** Triangles of each prop, for budgeting. */
export const propCosts = (): Record<string, number> => Object.fromEntries(PROP_KINDS.map((k) => [k, propBatch(k).triangles]))
