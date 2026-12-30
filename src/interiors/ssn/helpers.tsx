import { Batch, slab, stairs, wall, type Hole, type Opening, type PropItem } from '../../kit'
import { useInteractable } from '../../player'
import { useZone, type Zone } from '../../stage'
import type { P3 } from '../../types'
import { WALL, floorY, inner, type Box2, type Building } from '../../world/buildings'
import { useLift, type LiftStop } from '../../world/lift'
import { FLIGHTS, INNER_DOORS } from '../../world/rooms'
import { useEffect } from 'react'

export const SSN_BLUE = '#0b3d91'
export const SSN_DEEP = '#072863'
export const CREAM = '#f3eee4'
export const WARM_WALL = '#ede6d8'
export const GOLD = '#d99b26'
export const WOOD = '#8a6242'
export const FLOOR_THICK = 0.24

export function floorSlab(
  b: Batch,
  r: Box2,
  y: number,
  material: 'floorTile' | 'marble' | 'granite' | 'timber' | 'carpet' | 'messFloor' = 'floorTile',
  color?: string,
  holes: Hole[] = [],
): void {
  slab(b, { x: [r.x0, r.x1], z: [r.z0, r.z1], y, thickness: FLOOR_THICK, material, color, holes })
}

export function ceilingSlab(b: Batch, r: Box2, y: number, lightColor = '#fff7e8'): void {
  b.quad('plaster', [[r.x0, y, r.z0], [r.x1, y, r.z0], [r.x1, y, r.z1], [r.x0, y, r.z1]], { color: '#f7f4ee' })
  const w = r.x1 - r.x0, d = r.z1 - r.z0
  const nx = Math.max(1, Math.floor(w / 10))
  const nz = Math.max(1, Math.floor(d / 9))
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const lx = r.x0 + ((ix + 0.5) / nx) * w
      const lz = r.z0 + ((iz + 0.5) / nz) * d
      b.box('light', [lx, y - 0.03, lz], [1.4, 0.04, 0.42], { color: lightColor })
    }
  }
}

export function partition(
  b: Batch,
  from: [number, number],
  to: [number, number],
  y: number,
  height: number,
  openings: Opening[] = [],
  color = WARM_WALL,
): void {
  wall(b, {
    from,
    to,
    y,
    height,
    thickness: 0.2,
    material: 'plaster',
    color,
    innerColor: color,
    openings,
    frameColor: '#3a4250',
  })
}

/**
 * Builds floor slabs, ceilings, stair core enclosure, lift doors, and walkable flights for `building`.
 * Upper floors leave the stair core well open while keeping solid landing slabs at the arrival edge.
 */
export function buildCore(
  b: Batch,
  building: Building,
  opts: { groundMat?: 'floorTile' | 'marble' | 'granite' | 'timber' | 'carpet' | 'messFloor'; upperMat?: 'floorTile' | 'marble' | 'granite' | 'timber' | 'carpet' | 'messFloor'; groundColor?: string; upperColor?: string; extraUpperHoles?: Hole[]; skipFloorLevels?: number[] } = {},
): LiftStop[] {
  const core = building.core
  const hasCore = core.x1 - core.x0 > 0.5
  const inn = inner(building)
  const coreHole: Hole | null = hasCore
    ? {
      x: (core.x0 + core.x1) / 2,
      z: (core.z0 + core.z1) / 2,
      w: core.x1 - core.x0,
      d: core.z1 - core.z0,
    }
    : null

  for (const l of building.open) {
    if (opts.skipFloorLevels?.includes(l)) continue
    const y = floorY(building, l)
    const holes: Hole[] = l > 0 ? [...(coreHole ? [coreHole] : []), ...(opts.extraUpperHoles ?? [])] : []
    floorSlab(
      b,
      inn,
      y,
      l === 0 ? (opts.groundMat ?? 'marble') : (opts.upperMat ?? 'floorTile'),
      l === 0 ? (opts.groundColor ?? '#ede9e0') : (opts.upperColor ?? '#e6e1d7'),
      holes,
    )
    if (l === Math.max(...building.open) || building.open.length === 1) {
      ceilingSlab(b, inn, Math.min(building.height - 0.15, y + building.storey - FLOOR_THICK - 0.02))
    } else if (l === 0 && building.open.length > 1) {
      // Ceiling under level 1 omits core well too, handled simply as a flat sheet outside the core.
      const ce = y + building.storey - FLOOR_THICK - 0.04
      ceilingSlab(b, hasCore ? { x0: core.x1 <= inn.x0 + 10 ? core.x1 : inn.x0, x1: core.x1 <= inn.x0 + 10 ? inn.x1 : core.x0, z0: inn.z0, z1: inn.z1 } : inn, ce)
    }
  }

  if (!hasCore) return []

  const westSide = core.x0 <= inn.x0 + 0.5
  const edgeX = westSide ? core.x1 : core.x0
  const maxL = Math.max(...building.open)
  const coreDoors = INNER_DOORS.filter((d) => d.building === building.id && d.joins.some((j) => j.startsWith('core:')))
  const myFlights = FLIGHTS.filter((f) => f.building === building.id)

  // Solid base inside core at ground level.
  floorSlab(b, core, floorY(building, 0), 'granite', '#d6d4cf')

  for (let l = 0; l <= maxL; l++) {
    const y = floorY(building, l)
    const isOpen = building.open.includes(l)

    if (l > 0) {
      // Landings north & south of the stair flights inside the core (always solid for walking/turning!).
      const sample = myFlights[0]
      if (sample) {
        floorSlab(b, { x0: core.x0, x1: core.x1, z0: core.z0, z1: sample.z0 }, y, 'granite', '#d6d4cf')
        floorSlab(b, { x0: core.x0, x1: core.x1, z0: sample.z1, z1: core.z1 }, y, 'granite', '#d6d4cf')
      }
      // Half-landing between flights at level l - 0.5.
      if (sample && l <= maxL) {
        const ym = floorY(building, l - 1) + building.storey / 2
        floorSlab(b, { x0: core.x0, x1: core.x1, z0: core.z0, z1: sample.z0 }, ym, 'granite', '#cfcdd0')
        floorSlab(b, { x0: core.x0, x1: core.x1, z0: sample.z1, z1: core.z1 }, ym, 'granite', '#cfcdd0')
      }
    }

    if (!isOpen) continue
    const doorOnLevel = coreDoors.find((d) => d.level === l)
    const openings: Opening[] = doorOnLevel
      ? [{
        at: westSide ? doorOnLevel.p[2] - core.z0 : core.z1 - doorOnLevel.p[2],
        width: doorOnLevel.width,
        height: doorOnLevel.height,
        fill: 'open',
      }]
      : []
    const from: [number, number] = westSide ? [edgeX, core.z0] : [edgeX, core.z1]
    const to: [number, number] = westSide ? [edgeX, core.z1] : [edgeX, core.z0]
    partition(b, from, to, y, building.storey - FLOOR_THICK, openings, '#e2e6ee')
    partition(b, [core.x0, core.z0], [core.x1, core.z0], y, building.storey - FLOOR_THICK, [], '#e2e6ee')
    partition(b, [core.x1, core.z1], [core.x0, core.z1], y, building.storey - FLOOR_THICK, [], '#e2e6ee')

    // Lift cab door tucked neatly on the outer side of the core (clear of stairs).
    const liftX = westSide ? core.x0 + 1.35 : core.x1 - 1.35
    b.box('paint', [liftX, y + 1.2, core.z0 + 1.1], [1.7, 2.4, 1.3], { color: '#2b3445', collide: true })
    b.box('chrome', [liftX, y + 1.1, core.z0 + 1.78], [1.2, 2.1, 0.06], { color: '#c8d0da' })
    b.box('paint', [liftX, y + 2.3, core.z0 + 1.8], [0.44, 0.14, 0.06], { color: GOLD })
  }

  for (const f of myFlights) {
    const cx = (f.x0 + f.x1) / 2
    const cz = (f.z0 + f.z1) / 2
    const width = f.climbs === 'n' || f.climbs === 's' ? f.x1 - f.x0 : f.z1 - f.z0
    const ry = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[f.climbs]
    stairs(b, {
      p: [cx, f.y0, f.climbs === 'n' ? f.z1 : f.climbs === 's' ? f.z0 : cz],
      ry,
      width,
      rise: f.y1 - f.y0,
      tread: f.tread,
      rails: 'both',
      color: '#cfd5de',
    })
  }

  const stops: LiftStop[] = []
  for (const l of building.open) {
    const door = coreDoors.find((d) => d.level === l)
    const sx = door ? door.p[0] + (westSide ? 1.6 : -1.6) : (westSide ? core.x1 + 1.6 : core.x0 - 1.6)
    const sz = door ? door.p[2] : (core.z0 + core.z1) / 2
    stops.push({
      level: l,
      label: l === 0 ? 'Ground' : `Floor ${l}`,
      spawn: [sx, floorY(building, l), sz],
      heading: westSide ? -Math.PI / 2 : Math.PI / 2,
    })
  }
  return stops
}

export function liftPadOf(building: Building, level: number): P3 {
  const core = building.core
  const inn = inner(building)
  const westSide = core.x0 <= inn.x0 + 0.5
  return [
    westSide ? core.x1 + 0.45 : core.x0 - 0.45,
    floorY(building, level) + 1.2,
    (core.z0 + core.z1) / 2 - 1.8,
  ]
}

/** Registers lift stops + button interactables for every open floor of `building`. */
export function BuildingLift({ building, stops }: { building: Building; stops: LiftStop[] }) {
  const register = useLift((s) => s.register)
  const show = useLift((s) => s.show)
  useEffect(() => {
    if (stops.length > 1) register(building.id, stops)
  }, [building.id, register, stops])

  return (
    <>
      {stops.length > 1 && stops.map((st) => (
        <LiftButton key={st.level} id={`${building.id}:lift:${st.level}`} position={liftPadOf(building, st.level)} onOpen={() => show(building.id)} />
      ))}
    </>
  )
}

function LiftButton({ id, position, onOpen }: { id: string; position: P3; onOpen: () => void }) {
  useInteractable({ id, position, radius: 1.8, label: 'Use the lift', onInteract: onOpen })
  return null
}

/** Registers indoor reverb/rain shelter/footstep surface zone matching `building`. */
export function BuildingZone({ building, surface = 'stone' }: { building: Building; surface?: Zone['surface'] }) {
  const inn = inner(building)
  useZone({
    min: [inn.x0, floorY(building, 0) - 0.2, inn.z0],
    max: [inn.x1, building.height, inn.z1],
    indoor: true,
    surface,
  })
  return null
}

export function deskGrid(
  outTables: PropItem[],
  outChairs: PropItem[],
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  nx: number,
  nz: number,
  rot: number,
): void {
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const x = x0 + ((ix + 0.5) / nx) * (x1 - x0)
      const z = z0 + ((iz + 0.5) / nz) * (z1 - z0)
      outTables.push({ p: [x, y, z], r: rot })
      const ox = Math.sin(rot) * 0.72, oz = Math.cos(rot) * 0.72
      outChairs.push({ p: [x + ox, y, z + oz], r: rot })
    }
  }
}

export { WALL }
