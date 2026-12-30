import {
  ALUMNI_AVENUE_ANCHOR,
  BUILDINGS_LAYOUT,
  CAMPUS_BOUNDARY,
  CLOCK_TOWER_HUB,
  CRICKET_FIELD_ANCHOR,
  DASH_LOOP,
  FOUNTAIN_ANCHOR,
  GANAPATHY_TEMPLE_ANCHOR,
  HOSTEL_MESS_ANCHOR,
  INDOOR_SPORTS_ANCHOR,
  MAIN_GATE_ANCHOR,
  MAP_BOUNDS,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  OFFICIAL_LANDMARKS,
  ALUMNI_TREE_ANCHOR,
  ROAD_SPLINES,
  SHUTTLE_COMPLEX_ANCHOR,
  SNACKS_STORE_ANCHOR,
  SSN_OFFICIAL_GEO,
  SW_LAKE,
  TRACK_OVAL_ANCHOR,
  type LandmarkCategory,
  type MapBox,
  type MapPoint,
} from '../../data/ssnMapLayout'
import realMap from '../../data/ssnRealMap.json'
import type { P2 } from '../../types'
import { BUILDINGS } from '../../world/buildings'
import { PLACES, ROOMS } from '../../world/rooms'
import { unsure } from '../data/places'
import { roadEdgeClearance } from '../../world/site/planting'

/** Official SSN + SNU Chennai map viewport from `src/data/ssnMapLayout.ts` (1095 × 525 m). */
export const VIEW: MapBox = MAP_BOUNDS
export const MAP_W = VIEW.x1 - VIEW.x0
export const MAP_H = VIEW.z1 - VIEW.z0
export const toMap = (x: number, z: number): P2 => [(x - VIEW.x0) / MAP_W, (z - VIEW.z0) / MAP_H]

const BUILDING_STYLE: Record<LandmarkCategory, { fill: string; stroke: string }> = {
  gate: { fill: '#0b3d91', stroke: '#d99b26' },
  landmark: { fill: '#e8e6e1', stroke: '#252b31' },
  park: { fill: '#88b976', stroke: '#5d8f4f' },
  walkway: { fill: '#ede4d3', stroke: '#d99b26' },
  department: { fill: '#0b3d91', stroke: '#ffffff' },
  snu: { fill: '#187a82', stroke: '#f6e0a8' },
  library: { fill: '#f4e7c5', stroke: '#b87914' },
  'hostel-boys': { fill: '#2d6e52', stroke: '#dcece2' },
  'hostel-girls': { fill: '#3d8263', stroke: '#dcece2' },
  food: { fill: '#c98520', stroke: '#fff7e0' },
  'food-stall': { fill: '#d99b26', stroke: '#072863' },
  auditorium: { fill: '#9e4438', stroke: '#f6e0a8' },
  innovation: { fill: '#1a5cc8', stroke: '#ffffff' },
  admin: { fill: '#274675', stroke: '#d99b26' },
  academic: { fill: '#33619c', stroke: '#ffffff' },
  sport: { fill: '#456b8c', stroke: '#ffffff' },
  residential: { fill: '#5f7a6c', stroke: '#eef4f0' },
}

const poly = (g: CanvasRenderingContext2D, pts: readonly MapPoint[]) => {
  if (!pts.length) return
  g.beginPath()
  pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)))
  g.closePath()
}

/** Draws the official SSN + SNU Chennai campus directly from `src/data/ssnMapLayout.ts`. */
export function drawCampus(g: CanvasRenderingContext2D, s: number, detail: boolean) {
  g.save()
  g.scale(s, s)
  g.translate(-VIEW.x0, -VIEW.z0)
  g.lineCap = g.lineJoin = 'round'

  const fillPoly = (color: string, pts: readonly MapPoint[], stroke?: string, lw = 1) => {
    poly(g, pts)
    g.fillStyle = color
    g.fill()
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke() }
  }
  const strokePath = (color: string, lw: number, pts: readonly MapPoint[]) => {
    if (pts.length < 2) return
    g.strokeStyle = color
    g.lineWidth = lw
    g.beginPath()
    pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)))
    g.stroke()
  }

  // Surrounding Kalavakkam canvas + official campus boundary polygon.
  g.fillStyle = '#dde4ec'
  g.fillRect(VIEW.x0, VIEW.z0, MAP_W, MAP_H)
  fillPoly('#a8c796', CAMPUS_BOUNDARY, '#0b3d91', 2.4)

  // Prominent South-West Kalavakkam Lake behind Physics & Chem Lab & Cricket Field.
  fillPoly('#3f96c4', SW_LAKE.polygon, '#20658a', 2.0)
  g.save()
  g.strokeStyle = 'rgba(255,255,255,0.45)'
  g.lineWidth = 1.4
  g.beginPath()
  g.ellipse(SW_LAKE.centroid[0] - 28, SW_LAKE.centroid[1] - 32, 62, 18, -0.35, 0, Math.PI * 2)
  g.stroke()
  g.restore()

  // Real OSM parks & green plazas (incl. Clock Tower Park).
  for (const p of realMap.parks) {
    fillPoly('#88b976', p.polygon as unknown as MapPoint[], '#5d8f4f', 1.1)
  }

  // Parking lots.
  for (const lot of realMap.parking) {
    fillPoly('#c9d0da', lot.polygon as unknown as MapPoint[], '#7c8899', 1.0)
  }

  // Sports fields: Mech Grounds, Athletics Track, Football, SSN Cricket Field oval, Basketball & Tennis.
  const mg = MECH_GROUNDS_ANCHOR.bbox
  fillPoly('#c9ab7a', [[mg.x0, mg.z0], [mg.x1, mg.z0], [mg.x1, mg.z1], [mg.x0, mg.z1]], '#7d6238', 1.2)
  const mp = MECH_GROUNDS_ANCHOR.pitch
  g.fillStyle = '#edd8b6'
  g.fillRect(mp.x0, mp.z0, mp.x1 - mp.x0, mp.z1 - mp.z0)

  fillPoly('#b86d57', TRACK_OVAL_ANCHOR.polygon, '#f4f1ea', 1.3)
  const fb = TRACK_OVAL_ANCHOR.footballBbox
  g.fillStyle = '#468c57'
  g.fillRect(fb.x0, fb.z0, fb.x1 - fb.x0, fb.z1 - fb.z0)
  g.strokeStyle = '#f4f1ea'
  g.lineWidth = 1.0
  g.strokeRect(fb.x0, fb.z0, fb.x1 - fb.x0, fb.z1 - fb.z0)

  fillPoly('#499c5b', CRICKET_FIELD_ANCHOR.polygon, '#f4f1ea', 1.8)
  const [cx, cz] = CRICKET_FIELD_ANCHOR.centroid
  g.save()
  g.setLineDash([4, 4])
  g.strokeStyle = 'rgba(244,241,234,0.88)'
  g.lineWidth = 0.9
  g.beginPath(); g.ellipse(cx, cz, 20, 18, 0, 0, Math.PI * 2); g.stroke()
  g.restore()
  g.fillStyle = '#dec69b'
  g.fillRect(cx - 2.4, cz - 9, 4.8, 18)

  for (const b of TRACK_OVAL_ANCHOR.basketballCourts) {
    g.fillStyle = '#0b3d91'
    g.fillRect(b.bbox.x0, b.bbox.z0, b.bbox.x1 - b.bbox.x0, b.bbox.z1 - b.bbox.z0)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 0.9
    g.strokeRect(b.bbox.x0, b.bbox.z0, b.bbox.x1 - b.bbox.x0, b.bbox.z1 - b.bbox.z0)
  }
  for (const t of TRACK_OVAL_ANCHOR.tennisCourts) {
    g.fillStyle = '#2e6e58'
    g.fillRect(t.bbox.x0, t.bbox.z0, t.bbox.x1 - t.bbox.x0, t.bbox.z1 - t.bbox.z0)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 0.9
    g.strokeRect(t.bbox.x0, t.bbox.z0, t.bbox.x1 - t.bbox.x0, t.bbox.z1 - t.bbox.z0)
  }

  // All 42 real OSM road splines + Thiruporur Bypass on the far east.
  const roadsByKind = (k: string) => ROAD_SPLINES.filter((r) => r.kind === k)
  for (const r of roadsByKind('walkway')) strokePath('#ebe5d8', Math.max(2.6, r.width), r.points)
  for (const r of roadsByKind('ring')) {
    strokePath('#f4f1ea', r.width + 2.4, r.points)
    strokePath('#cfd6e0', r.width, r.points)
  }
  for (const r of roadsByKind('primary')) {
    strokePath('#f4f1ea', r.width + 3, r.points)
    strokePath('#bfc8d4', r.width, r.points)
  }
  for (const r of roadsByKind('highway')) {
    strokePath('#465060', Math.max(12, r.width), r.points)
    g.save()
    g.setLineDash([8, 7])
    strokePath('#f6d27a', 1.2, r.points)
    g.restore()
  }
  // Thiruporur Bypass outer corridor guide along east edge (x ≈ 590).
  const bx = SSN_OFFICIAL_GEO.thiruporurBypassX
  strokePath('#4d5766', 11, [[bx, VIEW.z0], [bx, VIEW.z1]])
  g.save()
  g.setLineDash([8, 7])
  strokePath('#e6edf5', 1.0, [[bx, VIEW.z0], [bx, VIEW.z1]])
  g.restore()

  // Alumni Avenue promenade band & Open Air Theater (SE of CSE, NW of Gents Hostel).
  const aa = ALUMNI_AVENUE_ANCHOR.bbox
  fillPoly('#ede4d3', [[aa.x0, aa.z0], [aa.x1, aa.z0], [aa.x1, aa.z1], [aa.x0, aa.z1]], '#d99b26', 1.2)
  const oatLawn = OAT_ANCHOR.lawn
  fillPoly('#7bb068', [[oatLawn.x0, oatLawn.z0], [oatLawn.x1, oatLawn.z0], [oatLawn.x1, oatLawn.z1], [oatLawn.x0, oatLawn.z1]], '#558744', 1.0)
  const oatStg = OAT_ANCHOR.stageRect
  fillPoly('#072863', [[oatStg.x0, oatStg.z0], [oatStg.x1, oatStg.z0], [oatStg.x1, oatStg.z1], [oatStg.x0, oatStg.z1]], '#d99b26', 1.2)

  // Subtle dashed Campus Dash loop (619.8 m).
  g.save()
  g.setLineDash([5, 5])
  strokePath('rgba(217, 155, 38, 0.9)', 1.9, [...DASH_LOOP.waypoints, DASH_LOOP.waypoints[0]])
  g.restore()

  // Flower-lined east OMR Main Gate entrance boulevard (NO fountain at Main Gate!).
  fillPoly('#dfd8ca', [[402, -15], [462, -15], [462, 6.2], [402, 6.2]], '#d99b26', 0.9)
  // Shade trees & colorful blooming flower canopy dots along boulevard, Alumni Avenue & Clock Tower Park.
  if (detail) {
    g.fillStyle = 'rgba(34, 86, 48, 0.65)'
    for (const [tx, tz] of realMap.trees as [number, number][]) {
      if (roadEdgeClearance(tx, tz) < 2.0) continue
      g.beginPath(); g.arc(tx, tz, 2.8, 0, Math.PI * 2); g.fill()
    }
    const bloom = ['#e03a82', '#f2c521', '#f05c2b', '#f7f4ec']
    for (let x = 200; x <= 448; x += 24) {
      g.fillStyle = bloom[(x / 24) % 4 | 0]
      g.beginPath(); g.arc(x, -16.5, 1.8, 0, Math.PI * 2); g.fill()
      g.beginPath(); g.arc(x + 6, 7.6, 1.8, 0, Math.PI * 2); g.fill()
    }
    for (let x = 26; x <= 162; x += 20) {
      g.fillStyle = bloom[(x / 20) % 4 | 0]
      g.beginPath(); g.arc(x, -43.2, 1.7, 0, Math.PI * 2); g.fill()
      g.beginPath(); g.arc(x + 5, -28.8, 1.7, 0, Math.PI * 2); g.fill()
    }
  }

  // All 38 official layout buildings colored distinctly by category.
  for (const b of BUILDINGS_LAYOUT) {
    const st = BUILDING_STYLE[b.category] ?? BUILDING_STYLE.academic
    fillPoly(st.fill, b.polygon, st.stroke, 1.0)
  }

  // Iconic Circular Fountain & Bougainvillea Pergola Garden Hub at [0, 0] (matching aerial reference photo).
  const [fx, fz] = FOUNTAIN_ANCHOR.center
  // 4 cardinal hedge-lined grey stone walkways radiating N (Clock Tower), S (ECE), E (CDC), W (Admin).
  const walkSeg = (x0: number, z0: number, x1: number, z1: number) => {
    const isH = Math.abs(x1 - x0) > Math.abs(z1 - z0)
    if (isH) {
      g.fillStyle = '#2d682a'; g.fillRect(Math.min(x0, x1), z0 - 2.1, Math.abs(x1 - x0), 4.2)
      g.fillStyle = '#c8cbd0'; g.fillRect(Math.min(x0, x1), z0 - 1.3, Math.abs(x1 - x0), 2.6)
    } else {
      g.fillStyle = '#2d682a'; g.fillRect(x0 - 2.1, Math.min(z0, z1), 4.2, Math.abs(z1 - z0))
      g.fillStyle = '#c8cbd0'; g.fillRect(x0 - 1.3, Math.min(z0, z1), 2.6, Math.abs(z1 - z0))
    }
  }
  walkSeg(fx, fz - 6.2, fx, -47.0)       // North from Fountain Garden
  walkSeg(fx, -47.0, 38.9, -47.0)        // East promenade straight onto Clock Tower apron
  walkSeg(38.9, -47.0, 38.9, -51.4)      // Entry into moved Clock Tower ([38.9, -65.4])
  walkSeg(fx, fz + 6.2, fx, 46.1)        // South to ECE Dept
  walkSeg(fx + 1.3, 25.0, 16.0, 25.0)    // Side path east to moved Central Library
  walkSeg(30.5, 5.9, 30.5, 46.1)         // CDC -> Central Library -> ECE link
  walkSeg(fx + 6.2, fz, 23.3, fz)        // East to CDC
  walkSeg(fx - 6.2, fz, -15.2, fz)       // West to Admin Block
  walkSeg(271.5, -82.1, 285.0, -82.1)    // Main Aud -> Alumni Memories Tree

  // 4 quarter-circle green garden lawns inside the pergola halo.
  g.fillStyle = '#2c6e34'
  g.beginPath(); g.arc(fx, fz, 9.2, 0, Math.PI * 2); g.fill()
  // Grey radial stone paver ring directly around the pool (r = 4.3..6.2 m).
  g.fillStyle = '#c8cbd0'
  g.beginPath(); g.arc(fx, fz, 6.2, 0, Math.PI * 2); g.fill()
  // Re-draw inner walkway crosses so they meet the radial ring crisply.
  g.fillStyle = '#c8cbd0'
  g.fillRect(fx - 1.3, fz - 10.6, 2.6, 21.2)
  g.fillRect(fx - 10.6, fz - 1.3, 21.2, 2.6)
  // Bright turquoise-blue circular tiled pool (r = 4.25 m) + rounded coping rim + central pedestal & saucer.
  g.fillStyle = '#d8dde2'
  g.beginPath(); g.arc(fx, fz, 4.45, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#1c92d2'
  g.beginPath(); g.arc(fx, fz, 4.2, 0, Math.PI * 2); g.fill()
  g.strokeStyle = '#d8f4ff'
  g.lineWidth = 0.7
  g.beginPath(); g.arc(fx, fz, 2.1, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#8b9299'
  g.beginPath(); g.arc(fx, fz, 0.85, 0, Math.PI * 2); g.fill()

  // Thick billowing 360-degree magenta & royal-purple bougainvillea floral halo (r = 8.4..12.1 m).
  const ringColors = ['#5a165b', '#7e1f7b', '#d11d7c', '#e83e91', '#1f4a28']
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2
    const rad = i % 2 === 0 ? 10.35 : 9.65
    g.fillStyle = ringColors[i % ringColors.length]
    g.beginPath()
    g.arc(fx + Math.cos(a) * rad, fz + Math.sin(a) * rad, 1.95, 0, Math.PI * 2)
    g.fill()
  }
  // Subtle night-inspired golden lantern dots inside the halo.
  g.fillStyle = '#f6c453'
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    g.beginPath()
    g.arc(fx + Math.cos(a) * 8.4, fz + Math.sin(a) * 8.4, 0.45, 0, Math.PI * 2)
    g.fill()
  }

  // Modern monolith Clock Tower moved to CLOCK_TOWER_HUB.center ([38.9, -65.4]) with full r = 14.4 m apron.
  const [ctx, ctz] = CLOCK_TOWER_HUB.center
  g.fillStyle = '#d39a91'
  g.beginPath(); g.arc(ctx, ctz, 14.4, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#e3e4e2'
  g.beginPath(); g.arc(ctx, ctz, 11.4, 0, Math.PI * 2); g.fill()
  g.strokeStyle = '#9ca2a8'
  g.lineWidth = 0.8
  g.beginPath(); g.arc(ctx, ctz, 8.6, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#232c36'
  g.beginPath(); g.arc(ctx, ctz, 4.6, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#e4e6e8'
  g.fillRect(ctx - 2.1, ctz - 2.1, 4.2, 4.2)
  g.fillStyle = '#1f252b'
  g.fillRect(ctx - 0.5, ctz - 2.1, 1.0, 4.2)

  // SSN Alumni Memories Tree beside Main Auditorium ([285, -82.1]).
  const [atx, atz] = ALUMNI_TREE_ANCHOR.center
  g.fillStyle = '#d99b26'
  g.beginPath(); g.arc(atx, atz, 8.4, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#2c6e34'
  g.beginPath(); g.arc(atx, atz, 6.8, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#fff0b3'
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    g.beginPath(); g.arc(atx + Math.cos(a) * 4.4, atz + Math.sin(a) * 4.4, 0.9, 0, Math.PI * 2); g.fill()
  }

  // Sports Corridor opposite Ladies Hostel: Shuttle Complex & Indoor Basketball + Glass Gym.
  const scb = SHUTTLE_COMPLEX_ANCHOR.bbox
  fillPoly('#1f7a4c', [[scb.x0, scb.z0], [scb.x1, scb.z0], [scb.x1, scb.z1], [scb.x0, scb.z1]], '#0b3d91', 1.2)
  const isb = INDOOR_SPORTS_ANCHOR.bbox
  fillPoly('#c9935b', [[isb.x0, isb.z0], [isb.x1, isb.z0], [isb.x1, isb.z1], [isb.x0, isb.z1]], '#072863', 1.4)
  g.fillStyle = '#5da9d6'
  g.fillRect(isb.x0 + 1, isb.z0 + 1, isb.x1 - isb.x0 - 2, 10)

  // Sri Ganapathy Temple east of SACE & north of entrance road ([422, -45]).
  const [tpx, tpz] = GANAPATHY_TEMPLE_ANCHOR.center
  g.fillStyle = '#d99b26'
  g.fillRect(tpx - 5.2, tpz - 5.2, 10.4, 10.4)
  g.fillStyle = '#a44a38'
  g.fillRect(tpx - 3.4, tpz - 3.4, 6.8, 6.8)
  g.fillStyle = '#ffd966'
  g.beginPath(); g.arc(tpx, tpz, 1.8, 0, Math.PI * 2); g.fill()

  // Campus Snacks & Beverages Store tucked between Civil & EEE and Chemical Engineering.
  const snp = SNACKS_STORE_ANCHOR.patio
  const snb = SNACKS_STORE_ANCHOR.bbox
  fillPoly('#e5dccb', [[snp.x0, snp.z0], [snp.x1, snp.z0], [snp.x1, snp.z1], [snp.x0, snp.z1]], '#c4a97d', 0.8)
  fillPoly('#d99b26', [[snb.x0, snb.z0], [snb.x1, snb.z0], [snb.x1, snb.z1], [snb.x0, snb.z1]], '#072863', 1.1)

  // Main OMR Entrance Gate on east edge.
  const mgb = MAIN_GATE_ANCHOR.bbox
  fillPoly('#0b3d91', [[mgb.x0, mgb.z0], [mgb.x1, mgb.z0], [mgb.x1, mgb.z1], [mgb.x0, mgb.z1]], '#d99b26', 1.8)

  // Clean zero-clutter zone labels matching official SSN map pins.
  if (detail) {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const label = (text: string, x: number, z: number, color = '#072863', size = 10, halo = 'rgba(255,255,255,0.9)') => {
      g.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`
      g.lineWidth = 3.0
      g.strokeStyle = halo
      g.strokeText(text, x, z)
      g.fillStyle = color
      g.fillText(text, x, z)
    }
    label('OMR Gate', MAIN_GATE_ANCHOR.centroid[0] - 2, MAIN_GATE_ANCHOR.centroid[1] + 20, '#072863', 10)
    label('SACE', 398, -54, '#072863', 9)
    label('Temple', tpx + 10, tpz + 11.0, '#7c2d12', 8.2)
    label('iFound', 363, -62, '#0b3d91', 9.5)
    label('Staff Qtrs', 274, -154, '#1c3a30', 9)
    label('Main Aud', 246, -98, '#6e2119', 9.2)
    label('Canteen', -207, -45.7, '#6e4204', 9.2)
    label('SoM', 181, -86, '#072863', 9.5)
    label('Fountain Garden', fx, fz - 16.5, '#8a1458', 8.5)
    label('Clock Tower', ctx + 10, ctz - 19.5, '#072863', 9.2)
    label('Ashwins', -6, -73, '#6e4204', 9)
    label('Alumni Ave', 112, -29, '#6e4704', 8.8)
    label('Library', 30.5, 36.5, '#6e4704', 8.8)
    label('Alumni Tree', atx + 12, atz + 13.5, '#6e4704', 8.5)
    label('CDC', 31, -2, '#072863', 7.5)
    label('CSE', 102, 23, '#072863', 8.8)
    label('IT', 62, 23, '#072863', 8.8)
    label('OAT', 122, 74, '#174224', 9.2)
    label('Gents Hostel', 192, 90, '#174224', 9.2)
    label('GH 5', 257, 98, '#174224', 8.5)
    label('UG Mess', HOSTEL_MESS_ANCHOR.center[0], HOSTEL_MESS_ANCHOR.center[1] + 10.5, '#6e4204', 8.4)
    label('Mech Lab', -60, -21, '#072863', 7.5)
    label('Mech', -79, 4, '#072863', 8.8)
    label('M.E Dept', -114, -46, '#072863', 8.4)
    label('Mech Grounds', -144, 10, '#4f3b1d', 8.8)
    label('ECE', 15, 76, '#072863', 9.2)
    label('Civil & EEE', 35, 170, '#072863', 9.2)
    label('Snacks', SNACKS_STORE_ANCHOR.center[0], SNACKS_STORE_ANCHOR.patio.z0 - 5.2, '#6e4204', 7.8)
    label('Chemical', 116, 167, '#072863', 9.2)
    label('Biomed', 172, 173, '#072863', 9.0)
    label('Ladies Hostel', -38, -110, '#174224', 9.5)
    label('Shuttle', -108, -124, '#072863', 8.2)
    label('Bball / Gym', -150, -126, '#072863', 8.2)
    label('Sports Complex', -211, -19, '#072863', 9.5)
    label("Fresher's", -186, 16, '#072863', 8.5)
    label('Mini Aud', -182, 56, '#6e2119', 8.5)
    label('Phys/Chem', -154, 88, '#072863', 8.5)
    label('SNU', -233, 10, '#0d4a52', 10)
    label('Cricket Stadium', -352, -28, '#174224', 10.2)
    label('Football Stadium', -277, -54, '#072863', 9.2)
    label('Kalavakkam Lake', -315, 178, '#ffffff', 11.5, 'rgba(18,64,94,0.85)')
    label('OMR Road', SSN_OFFICIAL_GEO.omrHighwayX, 118, '#f4f1ea', 10, 'rgba(30,38,52,0.85)')
    label('Thiruporur Bypass', bx - 2, -120, '#f4f1ea', 9.5, 'rgba(30,38,52,0.85)')
  }

  g.restore()
}

/** Room outlines of one floor, drawn over the mini-map while indoors. */
export function drawRooms(g: CanvasRenderingContext2D, building: string, level: number) {
  const b = BUILDINGS.find((x) => x.id === building)
  if (!b) return
  g.fillStyle = '#e8edf5'
  g.fillRect(b.rect.x0 + 0.5, b.rect.z0 + 0.5, b.rect.x1 - b.rect.x0 - 1, b.rect.z1 - b.rect.z0 - 1)
  g.fillStyle = '#c4cedd'
  if (b.core.x1 > b.core.x0 && b.core.z1 > b.core.z0) {
    g.fillRect(b.core.x0, b.core.z0, b.core.x1 - b.core.x0, b.core.z1 - b.core.z0)
  }
  g.lineWidth = 0.35
  g.strokeStyle = '#0b3d91'
  for (const r of ROOMS) if (r.building === building && r.level === level) {
    g.fillStyle = '#ffffff'
    g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0)
    g.strokeRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0)
  }
}

export interface Where { name: string; guess: boolean }
const GROUNDS: Where = { name: 'SSN Kalavakkam campus', guess: false }
const inside = (r: MapBox, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1

function inPoly(pts: readonly MapPoint[], x: number, z: number): boolean {
  let hit = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit
  }
  return hit
}

/** Nearest named official SSN + SNU Chennai zone or room for the HUD readout. */
export function whereAt(x: number, y: number, z: number): Where {
  for (const r of ROOMS) if (inside(r, x, z) && y > r.spawn[1] - 1 && y < r.spawn[1] + 3) return { name: r.name, guess: unsure(r) }
  for (const b of BUILDINGS) if (inside(b.rect, x, z) && y < b.height) return { name: b.name, guess: false }
  if (Math.hypot(x - FOUNTAIN_ANCHOR.center[0], z - FOUNTAIN_ANCHOR.center[1]) <= 12.2) return { name: FOUNTAIN_ANCHOR.name, guess: false }
  if (Math.hypot(x - CLOCK_TOWER_HUB.center[0], z - CLOCK_TOWER_HUB.center[1]) <= 14.4) return { name: 'Clock Tower Park', guess: false }
  if (Math.hypot(x - ALUMNI_TREE_ANCHOR.center[0], z - ALUMNI_TREE_ANCHOR.center[1]) <= 8.5) return { name: ALUMNI_TREE_ANCHOR.name, guess: false }
  if (inside(MAIN_GATE_ANCHOR.bbox, x, z) || Math.hypot(x - MAIN_GATE_ANCHOR.centroid[0], z - MAIN_GATE_ANCHOR.centroid[1]) < 22) return { name: 'OMR Main Gate', guess: false }
  if (inside(ALUMNI_AVENUE_ANCHOR.bbox, x, z)) return { name: 'Alumni Avenue', guess: false }
  if (inside(OAT_ANCHOR.bbox, x, z)) return { name: 'Open Air Theater', guess: false }
  if (inside(SNACKS_STORE_ANCHOR.patio, x, z)) return { name: SNACKS_STORE_ANCHOR.name, guess: false }
  if (inside(MECH_GROUNDS_ANCHOR.bbox, x, z)) return { name: 'Mech Grounds', guess: false }
  if (inPoly(CRICKET_FIELD_ANCHOR.polygon, x, z)) return { name: 'SSN Cricket Field', guess: false }
  if (inPoly(TRACK_OVAL_ANCHOR.polygon, x, z)) return { name: 'Sports Complex Track', guess: false }
  if (inPoly(SW_LAKE.polygon, x, z)) return { name: 'Kalavakkam Lake', guess: false }
  for (const b of BUILDINGS_LAYOUT) if (inPoly(b.polygon, x, z)) return { name: b.name, guess: false }
  if (inPoly(CLOCK_TOWER_HUB.parkPolygon, x, z)) return { name: 'Clock Tower Park', guess: false }
  let best = GROUNDS, least = 55
  for (const l of Object.values(OFFICIAL_LANDMARKS)) {
    const d = Math.hypot(l.centroid[0] - x, l.centroid[1] - z)
    if (d < least) { least = d; best = { name: l.officialPin, guess: false } }
  }
  for (const p of PLACES) {
    const d = Math.hypot(p.spawn[0] - x, p.spawn[2] - z)
    if (d < least) { least = d; best = { name: p.name, guess: unsure(p) } }
  }
  return best
}
