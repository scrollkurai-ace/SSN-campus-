import { useMemo } from 'react'
import { Batch, BatchMesh, Props, Signboard, type PropItem } from '../../kit'
import { floorY, inner, type Building } from '../../world/buildings'
import { BuildingLift, BuildingZone, SSN_DEEP, buildCore, deskGrid } from './helpers'

export interface SsnRoomSpec {
  building: Building
  title: string
  subtitle: string
  accent: string
  kind?: 'academic' | 'lab' | 'library' | 'auditorium' | 'ifound' | 'canteen' | 'hostel' | 'stadium'
}

/**
 * Parameterized low-poly interior builder derived strictly from `building.rect`, `building.core`,
 * and `building.open`. Ensures clean navigation, zero invisible walls, lifts on multi-storey blocks,
 * and recognizable campus furnishings for all 18 real OSM enterable buildings!
 */
export function SsnInterior({ spec }: { spec: SsnRoomSpec }) {
  const { building, title, subtitle, accent, kind = 'academic' } = spec

  const { batch, stops, desks, chairs, shelves, tables, beds, sofas, planters } = useMemo(() => {
    const b = new Batch()
    const groundMat =
      kind === 'library' || kind === 'auditorium' ? 'carpet' :
      kind === 'stadium' ? 'timber' :
      kind === 'canteen' ? 'messFloor' :
      kind === 'hostel' ? 'granite' : 'marble'
    const groundColor =
      kind === 'library' ? '#3f5169' :
      kind === 'auditorium' ? '#4f333b' :
      kind === 'stadium' ? '#d7b98c' :
      kind === 'canteen' ? '#e8e0d2' :
      kind === 'hostel' ? '#ded9cf' : '#ece8df'

    const stops = buildCore(b, building, {
      groundMat,
      groundColor,
      upperMat: kind === 'library' ? 'carpet' : 'floorTile',
      upperColor: kind === 'library' ? '#485a73' : '#e6e2da',
    })

    const inn = inner(building)
    const c = building.core
    const hasCore = c.x1 - c.x0 > 0.5
    // Primary free area on each floor (clear of stair core & entry door).
    const area = hasCore
      ? (() => {
        const candidates = [
          { x0: inn.x0, x1: c.x0 - 0.5, z0: inn.z0, z1: inn.z1 },
          { x0: c.x1 + 0.5, x1: inn.x1, z0: inn.z0, z1: inn.z1 },
          { x0: inn.x0, x1: inn.x1, z0: inn.z0, z1: c.z0 - 0.5 },
          { x0: inn.x0, x1: inn.x1, z0: c.z1 + 0.5, z1: inn.z1 },
        ]
        return candidates.sort((a, d) => Math.max(0, d.x1 - d.x0) * Math.max(0, d.z1 - d.z0) - Math.max(0, a.x1 - a.x0) * Math.max(0, a.z1 - a.z0))[0]
      })()
      : inn

    const y0 = floorY(building, 0)
    const y1 = building.open.includes(1) ? floorY(building, 1) : y0
    const cx = (area.x0 + area.x1) / 2
    const cz = (area.z0 + area.z1) / 2
    const aw = area.x1 - area.x0
    const ad = area.z1 - area.z0
    // Keep 3.5 m inside the main entrance clear.
    const d = building.doors[0]
    const padN = d.side === 'n' ? 4.2 : 1.8
    const padS = d.side === 's' ? 4.2 : 1.8
    const padW = d.side === 'w' ? 4.2 : 1.8
    const padE = d.side === 'e' ? 4.2 : 1.8
    const fx0 = area.x0 + padW, fx1 = area.x1 - padE
    const fz0 = area.z0 + padN, fz1 = area.z1 - padS
    const fw = Math.max(2, fx1 - fx0)
    const fd = Math.max(2, fz1 - fz0)

    const desks: PropItem[] = []
    const chairs: PropItem[] = []
    const shelves: PropItem[] = []
    const tables: PropItem[] = []
    const beds: PropItem[] = []
    const sofas: PropItem[] = []
    const planters: PropItem[] = []

    if (kind === 'auditorium') {
      const stageD = Math.min(5.0, Math.max(3.0, fd * 0.25))
      const stageZ = d.side === 's' ? area.z0 + stageD / 2 + 0.6 : area.z1 - stageD / 2 - 0.6
      b.box('timber', [cx, y0 + 0.45, stageZ], [Math.max(4, fw - 2), 0.9, stageD], { color: '#5c402c', collide: true })
      b.box('fabric', [cx, y0 + 3.0, stageZ + (d.side === 's' ? -stageD / 2 + 0.2 : stageD / 2 - 0.2)], [Math.max(4, fw - 2), 4.2, 0.25], { color: accent })
      const nRows = Math.max(2, Math.floor((fd - stageD - 2) / 1.8))
      const nCols = Math.max(3, Math.floor((fw - 2) / 1.2))
      for (let r = 0; r < nRows; r++) {
        const rz = d.side === 's' ? stageZ + stageD / 2 + 2.2 + r * 1.6 : stageZ - stageD / 2 - 2.2 - r * 1.6
        for (let k = 0; k < nCols; k++) {
          const rx = fx0 + 1 + ((k + 0.5) / nCols) * (fw - 2)
          if (Math.abs(rx - cx) < 1.2) continue
          chairs.push({ p: [rx, y0, rz], r: d.side === 's' ? Math.PI : 0, color: '#9c2233' })
        }
      }
    } else if (kind === 'library') {
      const rows = Math.max(2, Math.min(4, Math.floor(fw / 5.5)))
      const cols = Math.max(2, Math.min(4, Math.floor(fd / 5.5)))
      for (let ix = 0; ix < rows; ix++) {
        for (let iz = 0; iz < cols; iz++) {
          const sx = fx0 + ((ix + 0.5) / rows) * fw
          const sz = fz0 + ((iz + 0.5) / cols) * fd
          if (Math.hypot(sx - cx, sz - cz) < 5.5) continue
          shelves.push({ p: [sx, y0, sz], r: 0 })
        }
      }
      deskGrid(tables, chairs, Math.max(fx0, cx - 5), Math.min(fx1, cx + 5), Math.max(fz0, cz - 5), Math.min(fz1, cz + 5), y0, 2, 2, 0)
      if (building.open.includes(1)) {
        deskGrid(tables, chairs, fx0 + 1, fx1 - 1, fz0 + 1, fz1 - 1, y1, 2, 3, 0)
      }
    } else if (kind === 'canteen') {
      b.box('concrete', [cx, y0 + 0.55, fz0 + 0.8], [Math.max(4, fw - 2), 1.1, 1.0], { color: '#d8cfc0', collide: true })
      b.box('paint', [cx, y0 + 0.5, fz0 + 1.32], [Math.max(4, fw - 2), 0.9, 0.06], { color: accent })
      const nx = Math.max(1, Math.min(3, Math.floor(fw / 3.4)))
      const nz = Math.max(1, Math.min(3, Math.floor((fd - 2.5) / 3.0)))
      deskGrid(tables, chairs, fx0 + 0.8, fx1 - 0.8, fz0 + 3.0, fz1 - 0.5, y0, nx, nz, 0)
    } else if (kind === 'hostel') {
      sofas.push({ p: [cx, y0, cz], r: 0, color: accent })
      b.box('timber', [cx, y0 + 0.55, fz0 + 1.2], [Math.min(4.2, fw * 0.5), 1.1, 0.9], { color: '#6b4e38', collide: true })
      if (building.open.includes(1)) {
        beds.push({ p: [fx0 + 2.2, y1, fz0 + 2.2], r: 0 })
        beds.push({ p: [fx1 - 2.2, y1, fz0 + 2.2], r: 0 })
        sofas.push({ p: [cx, y1, fz1 - 2.2], r: Math.PI, color: accent })
      }
    } else if (kind === 'stadium') {
      b.box('paint', [cx, y0 + 0.02, cz], [Math.max(6, aw * 0.55), 0.04, Math.max(6, ad * 0.55)], { color: '#1b5f9e' })
      if (building.open.includes(1)) {
        b.box('paint', [cx, y1 + 0.76, cz], [1.52, 0.06, 2.74], { color: '#1b5f9e', collide: true })
        b.box('line', [cx, y1 + 0.8, cz], [0.04, 0.02, 2.74])
      }
    } else if (kind === 'ifound') {
      b.box('timber', [cx, y0 + 0.18, fz0 + 1.5], [Math.min(7, fw - 1), 0.36, 2.6], { color: '#5c4330', collide: true })
      b.box('lampGlow', [cx, y0 + 2.0, fz0 + 0.3], [Math.min(5.5, fw - 2), 1.9, 0.06], { color: '#7dd3fc' })
      deskGrid(tables, chairs, fx0 + 1, fx1 - 1, fz0 + 4, fz1 - 1, y0, 2, 2, 0)
    } else {
      // Academic / department block / lab / SNU studio.
      b.box('timber', [cx, y0 + 0.55, fz0 + 1.4], [Math.min(3.8, fw * 0.5), 1.1, 0.85], { color: '#704f36', collide: true })
      b.box('paint', [cx, y0 + 0.52, fz0 + 1.84], [Math.min(3.8, fw * 0.5), 0.9, 0.06], { color: accent })
      const nx = Math.max(1, Math.min(4, Math.floor(fw / 3.8)))
      const nz = Math.max(1, Math.min(3, Math.floor((fd - 2.5) / 3.6)))
      deskGrid(desks, chairs, fx0 + 1.0, fx1 - 1.0, fz0 + 3.2, fz1 - 0.8, y0, nx, nz, 0)
      if (building.open.includes(1)) {
        deskGrid(desks, chairs, fx0 + 1.2, fx1 - 1.2, fz0 + 1.5, fz1 - 1.5, y1, nx, nz, Math.PI / 2)
      }
    }

    planters.push({ p: [area.x0 + 1.4, y0, area.z0 + 1.4], r: 0 })
    if (aw > 8 && ad > 8) planters.push({ p: [area.x1 - 1.4, y0, area.z1 - 1.4], r: 1.5 })

    return { batch: b, stops, desks, chairs, shelves, tables, beds, sofas, planters }
  }, [building, accent, kind])

  const inn = inner(building)
  const cx = (inn.x0 + inn.x1) / 2
  const cz = (inn.z0 + inn.z1) / 2

  return (
    <group name={`interior-${building.id}`}>
      <BatchMesh batch={batch} castShadow={false} />
      {desks.length > 0 && <Props kind="classDesk" items={desks} castShadow={false} />}
      {tables.length > 0 && <Props kind={kind === 'canteen' ? 'messTable' : 'longDesk'} items={tables} castShadow={false} />}
      {chairs.length > 0 && <Props kind={kind === 'auditorium' ? 'auditoriumSeat' : kind === 'canteen' ? 'messChair' : 'libraryChair'} items={chairs} castShadow={false} />}
      {shelves.length > 0 && <Props kind="libraryShelf" items={shelves} castShadow={false} />}
      {beds.length > 0 && <Props kind="hostelBed" items={beds} castShadow={false} />}
      {sofas.length > 0 && <Props kind="sofa" items={sofas} castShadow={false} />}
      {planters.length > 0 && <Props kind="planter" items={planters} castShadow={false} />}
      <Signboard
        position={[cx, floorY(building, 0) + 2.8, cz]}
        rotation={[0, 0, 0]}
        width={Math.min(5.6, Math.max(3.4, (inn.x1 - inn.x0) * 0.45))}
        height={1.0}
        lines={[title, subtitle]}
        color="#ffffff"
        background={kind === 'academic' ? accent : SSN_DEEP}
        border
        subScale={0.44}
      />
      <BuildingLift building={building} stops={stops} />
      <BuildingZone building={building} surface={kind === 'library' || kind === 'auditorium' ? 'carpet' : kind === 'stadium' ? 'wood' : 'stone'} />
    </group>
  )
}
