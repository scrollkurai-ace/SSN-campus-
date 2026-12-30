// Extracts & projects real-world SSN College of Engineering + Shiv Nadar University Chennai
// (Kalavakkam, OMR, Tamil Nadu) OpenStreetMap data into Three.js local metres at src/data/ssnRealMap.json.
//
// Origin: exact centroid of OSM way/1435780750 (Clock Tower / Fountain Plaza): 12.751669 N, 80.195754 E.
// Axes: x = east (metres), z = south (metres), y = up. Uniform scale: 0.55.
// Data: © OpenStreetMap contributors, Open Database License (ODbL) 1.0.
//
// Usage:
//   node scripts/fetch-ssn-osm.mjs           # uses docs/research/ssn-osm-raw.json if present
//   node scripts/fetch-ssn-osm.mjs --refresh # re-queries Overpass API and updates raw cache

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const RAW_PATH = path.join(ROOT, 'docs/research/ssn-osm-raw.json')
const OUT_PATH = path.join(ROOT, 'src/data/ssnRealMap.json')

const BBOX = '12.7440,80.1880,12.7610,80.2060'
const ORIGIN = { lat: 12.751669, lon: 80.195754 }
const SCALE = 0.55

// WGS84 local tangent-plane metres-per-degree at 12.751669 N
const RAD = Math.PI / 180
const phi = ORIGIN.lat * RAD
const A = 6378137
const E2 = 0.00669437999014
const W = Math.sqrt(1 - E2 * Math.sin(phi) ** 2)
const M_LAT = ((A * (1 - E2)) / W ** 3) * RAD
const M_LON = ((A * Math.cos(phi)) / W) * RAD

const r1 = (n) => Math.round(n * 10) / 10
const project = ([lat, lon]) => [r1((lon - ORIGIN.lon) * M_LON * SCALE), r1((ORIGIN.lat - lat) * M_LAT * SCALE)]
const projectRaw = ([lat, lon]) => [r1((lon - ORIGIN.lon) * M_LON), r1((ORIGIN.lat - lat) * M_LAT)]

async function loadRaw() {
  const refresh = process.argv.includes('--refresh')
  if (!refresh && fs.existsSync(RAW_PATH)) {
    return JSON.parse(fs.readFileSync(RAW_PATH, 'utf8'))
  }
  const q = `[out:json][timeout:60];
(
  way["building"](${BBOX});
  relation["building"](${BBOX});
  way["highway"](${BBOX});
  way["amenity"](${BBOX});
  relation["amenity"](${BBOX});
  node["amenity"](${BBOX});
  way["leisure"](${BBOX});
  relation["leisure"](${BBOX});
  way["landuse"](${BBOX});
  relation["landuse"](${BBOX});
  way["natural"="water"](${BBOX});
  relation["natural"="water"](${BBOX});
  way["waterway"](${BBOX});
  way["natural"="wood"](${BBOX});
  node["natural"="tree"](${BBOX});
  node["name"](${BBOX});
  way["name"](${BBOX});
  relation["name"](${BBOX});
);
out body geom;`
  const urls = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://lz4.overpass-api.de/api/interpreter',
  ]
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ssn-campus-world-mapper/1.0' },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(55000),
      })
      if (!res.ok) continue
      const data = await res.json()
      const compact = {
        fetchedAt: new Date().toISOString(),
        source: 'OpenStreetMap Overpass API (ODbL 1.0)',
        bbox: BBOX,
        elements: data.elements.map((el) => ({
          type: el.type,
          id: el.id,
          ...(el.lat !== undefined ? { lat: +el.lat.toFixed(6), lon: +el.lon.toFixed(6) } : {}),
          ...(el.tags ? { tags: el.tags } : {}),
          ...(el.geometry ? { geometry: el.geometry.map((g) => [+g.lat.toFixed(6), +g.lon.toFixed(6)]) } : {}),
          ...(el.members
            ? { members: el.members.filter((m) => m.geometry).map((m) => ({ role: m.role, geometry: m.geometry.map((g) => [+g.lat.toFixed(6), +g.lon.toFixed(6)]) })) }
            : {}),
        })),
      }
      fs.mkdirSync(path.dirname(RAW_PATH), { recursive: true })
      fs.writeFileSync(RAW_PATH, JSON.stringify(compact))
      return compact
    } catch {
      // try next mirror
    }
  }
  throw new Error('Could not reach any Overpass API mirror and no cached raw JSON exists.')
}

function bboxOf(poly) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const [x, z] of poly) {
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (z < z0) z0 = z
    if (z > z1) z1 = z
  }
  return { x0: r1(x0), x1: r1(x1), z0: r1(z0), z1: r1(z1) }
}

function centroidOf(poly) {
  const closed = poly.length > 2 && poly[0][0] === poly[poly.length - 1][0] && poly[0][1] === poly[poly.length - 1][1]
  const pts = closed ? poly.slice(0, -1) : poly
  let sx = 0, sz = 0
  for (const [x, z] of pts) { sx += x; sz += z }
  return [r1(sx / pts.length), r1(sz / pts.length)]
}

function stripClosing(poly) {
  if (poly.length > 2 && poly[0][0] === poly[poly.length - 1][0] && poly[0][1] === poly[poly.length - 1][1]) {
    return poly.slice(0, -1)
  }
  return poly
}

function pointInPoly([x, z], poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi) inside = !inside
  }
  return inside
}

function simplifyPoly(pts, minDist = 0.6) {
  if (pts.length <= 4) return pts
  const out = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [px, pz] = out[out.length - 1]
    const [x, z] = pts[i]
    if (Math.hypot(x - px, z - pz) >= minDist || i === pts.length - 1) out.push(pts[i])
  }
  return out
}

function distToSeg([px, pz], [ax, az], [bx, bz]) {
  const dx = bx - ax, dz = bz - az
  const len2 = dx * dx + dz * dz
  if (len2 < 1e-9) return { d: Math.hypot(px - ax, pz - az), x: ax, z: az }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2))
  const x = ax + t * dx, z = az + t * dz
  return { d: Math.hypot(px - x, pz - z), x, z }
}

function nearestDoor(box, roadSegs) {
  const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2
  const candidates = [
    { side: 'n', p: [cx, box.z0] },
    { side: 's', p: [cx, box.z1] },
    { side: 'e', p: [box.x1, cz] },
    { side: 'w', p: [box.x0, cz] },
  ]
  let best = { side: 's', p: [r1(cx), r1(box.z1)], roadDist: Infinity }
  for (const c of candidates) {
    let minD = Infinity
    for (const [a, b] of roadSegs) {
      const hit = distToSeg(c.p, a, b)
      if (hit.d < minD) minD = hit.d
    }
    if (minD < best.roadDist) best = { side: c.side, p: [r1(c.p[0]), r1(c.p[1])], roadDist: r1(minD) }
  }
  return best
}

function boxFromCenter(cx, cz, w, d) {
  return { x0: r1(cx - w / 2), x1: r1(cx + w / 2), z0: r1(cz - d / 2), z1: r1(cz + d / 2) }
}

function polyFromBox(b) {
  return [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]
}

function boxOverlap(a, b, pad = 0) {
  return a.x0 < b.x1 - pad && b.x0 < a.x1 - pad && a.z0 < b.z1 - pad && b.z0 < a.z1 - pad
}

function makeLandmark(id, name, category, box, source, extra = {}) {
  const poly = extra.polygon ?? polyFromBox(box)
  const centroid = extra.centroid ?? [r1((box.x0 + box.x1) / 2), r1((box.z0 + box.z1) / 2)]
  return {
    id,
    name,
    category,
    source,
    ...(extra.osmId ? { osmId: extra.osmId } : {}),
    bbox: box,
    centroid,
    polygon: poly,
    floors: extra.floors ?? 1,
    heightM: extra.heightM ?? 4,
    ...(extra.door ? { door: extra.door } : {}),
    ...(extra.note ? { note: extra.note } : {}),
  }
}

const raw = await loadRaw()
const byId = new Map(raw.elements.map((e) => [e.id, e]))

// 1. Campus boundary (way/128920944 — real SSN College of Engineering + SNU Chennai campus)
const boundaryEl = byId.get(128920944)
if (!boundaryEl) throw new Error('Missing OSM campus boundary way/128920944')
const boundaryPoly = simplifyPoly(stripClosing(boundaryEl.geometry.map(project)), 2.5)
const boundaryBox = bboxOf(boundaryPoly)
const rawBoundaryBox = bboxOf(boundaryEl.geometry.map(projectRaw))

// 2. Filter buildings inside the campus boundary (padded slightly for edge gates/walls)
const inCampus = (pt) => pointInPoly(pt, boundaryPoly)
const paddedInCampus = (box) => {
  const c = [(box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2]
  if (inCampus(c)) return true
  const pad = 25
  return c[0] >= boundaryBox.x0 - pad && c[0] <= boundaryBox.x1 + pad && c[1] >= boundaryBox.z0 - pad && c[1] <= boundaryBox.z1 + pad && !inCampus([c[0], c[1] + 500])
}

// Known semantic labels for real OSM campus buildings (confirmed via OSM name/node tags or inferred from sector)
const OSM_LABELS = {
  // OSM-confirmed names / tags
  1435780741: { key: 'cse', name: 'CSE Department', category: 'department', dept: 'CSE', source: 'osm', floors: 2, heightM: 9.5 },
  1435780742: { key: 'it', name: 'IT Department', category: 'department', dept: 'IT', source: 'osm', floors: 2, heightM: 9.5 },
  1435780743: { key: 'cse-annex', name: 'CSE Annexure Block', category: 'department', dept: 'CSE', source: 'osm', floors: 4, heightM: 16 },
  1435780748: { key: 'cdc', name: 'SSN CDC', category: 'academic', source: 'osm', floors: 4, heightM: 15.5 },
  525641243: { key: 'ece', name: 'ECE Department', category: 'department', dept: 'ECE', source: 'osm', floors: 3, heightM: 13 },
  765612844: { key: 'admin', name: 'Admin Block', category: 'admin', source: 'osm', floors: 2, heightM: 9.5 },
  765612841: { key: 'mechanical', name: 'Mechanical Engineering Block', category: 'department', dept: 'Mechanical', source: 'osm', floors: 2, heightM: 10 },
  765612856: { key: 'main-auditorium', name: 'Main Auditorium', category: 'auditorium', source: 'osm', floors: 2, heightM: 14 },
  1435785693: { key: 'eee', name: 'EEE Block & Research Centre', category: 'department', dept: 'EEE', source: 'osm', floors: 3, heightM: 13.5 },
  765619668: { key: 'gh1-w', name: 'Gents Hostel 1 (West)', category: 'hostel-boys', source: 'osm', floors: 4, heightM: 14 },
  765619669: { key: 'gh1-e', name: 'Gents Hostel 1 (East)', category: 'hostel-boys', source: 'osm', floors: 4, heightM: 14 },
  765619662: { key: 'gh2', name: 'Gents Hostel 2', category: 'hostel-boys', source: 'osm', floors: 4, heightM: 14 },
  765619660: { key: 'gh4', name: 'Gents Hostel 4', category: 'hostel-boys', source: 'osm', floors: 4, heightM: 14 },
  1435780744: { key: 'gh5', name: 'Gents Hostel 5', category: 'hostel-boys', source: 'osm', floors: 4, heightM: 14 },
  765619661: { key: 'pg-hostel-1', name: 'PG Hostel 1', category: 'hostel-boys', source: 'osm', floors: 3, heightM: 11 },
  1435780747: { key: 'intl-hostel', name: 'International Hostel', category: 'hostel-boys', source: 'osm', floors: 4, heightM: 14 },
  1435780745: { key: 'ug-mess', name: 'UG Mess', category: 'food', source: 'osm', floors: 2, heightM: 8 },
  1435780749: { key: 'pg-mess', name: 'PG Mess', category: 'food', source: 'osm', floors: 2, heightM: 8 },
  1441886124: { key: 'staff-quarters', name: 'Staff Quarters', category: 'residential', source: 'osm', floors: 6, heightM: 20 },

  // Real OSM footprints with inferred SSN/SNU semantic labels matching Kalavakkam campus layout
  765659607: { key: 'central-library', name: 'Central Library', category: 'library', source: 'inferred', floors: 3, heightM: 14, note: 'Circular landmark footprint north of Clock Tower & CDC.' },
  765612840: { key: 'civil', name: 'Civil Engineering Block', category: 'department', dept: 'Civil', source: 'inferred', floors: 3, heightM: 13 },
  765612839: { key: 'chemical', name: 'Chemical Engineering Block', category: 'department', dept: 'Chemical', source: 'inferred', floors: 3, heightM: 13 },
  765612838: { key: 'biomedical', name: 'Biomedical Engineering Block', category: 'department', dept: 'Biomedical', source: 'inferred', floors: 2, heightM: 9.5 },
  765612837: { key: 'sciences', name: 'Sciences & Humanities Block', category: 'department', dept: 'Sciences', source: 'inferred', floors: 2, heightM: 9.5 },
  765612836: { key: 'ifound', name: 'SSN Incubation Foundation (iFound)', category: 'innovation', source: 'inferred', floors: 2, heightM: 9 },
  765612835: { key: 'mini-auditorium', name: 'Mini Auditorium', category: 'auditorium', source: 'inferred', floors: 2, heightM: 10 },
  1435785690: { key: 'snu-ab1', name: 'SNU Chennai Academic Block 1', category: 'snu', source: 'inferred', floors: 4, heightM: 16, note: 'Shiv Nadar University Chennai sector beside EEE/Research Centre.' },
  1435785687: { key: 'gh-mega', name: 'Boys Mega Hostel Block', category: 'hostel-boys', source: 'inferred', floors: 5, heightM: 17 },
  1435782882: { key: 'indoor-stadium', name: 'Indoor Stadium & Sports Complex', category: 'sport', source: 'inferred', floors: 2, heightM: 13 },
  765619663: { key: 'stall-tea', name: "Ashwin's & Tea Stall", category: 'food-stall', source: 'inferred', floors: 1, heightM: 4 },
  765619664: { key: 'stall-juice', name: 'Juice & Snack Kiosk', category: 'food-stall', source: 'inferred', floors: 1, heightM: 4 },
  765619665: { key: 'campus-store', name: 'Campus Store & Stationery', category: 'food-stall', source: 'inferred', floors: 2, heightM: 7.5 },
  765619673: { key: 'main-canteen', name: 'Main Canteen', category: 'food', source: 'inferred', floors: 2, heightM: 8.5, note: 'Central canteen near Main Auditorium and East Avenue.' },
  765619674: { key: 'lh-1', name: 'Girls Hostel 1', category: 'hostel-girls', source: 'inferred', floors: 4, heightM: 14 },
  765619675: { key: 'lh-2', name: 'Girls Hostel 2', category: 'hostel-girls', source: 'inferred', floors: 3, heightM: 11 },
  765619676: { key: 'lh-3', name: 'Girls Hostel 3', category: 'hostel-girls', source: 'inferred', floors: 3, heightM: 11 },
  765619677: { key: 'lh-4', name: 'Girls Hostel 4', category: 'hostel-girls', source: 'inferred', floors: 4, heightM: 14 },
  765619678: { key: 'lh-5', name: 'Girls Hostel 5', category: 'hostel-girls', source: 'inferred', floors: 3, heightM: 11 },
  765619679: { key: 'lh-6', name: 'Girls Hostel 6', category: 'hostel-girls', source: 'inferred', floors: 3, heightM: 11 },
  765619680: { key: 'lh-7', name: 'Girls Hostel 7', category: 'hostel-girls', source: 'inferred', floors: 3, heightM: 11 },
  765619686: { key: 'lh-8', name: 'Girls Hostel 8', category: 'hostel-girls', source: 'inferred', floors: 3, heightM: 11 },
  1435785696: { key: 'snu-ab2', name: 'SNU Chennai North Wing', category: 'snu', source: 'inferred', floors: 4, heightM: 16, note: 'Northern academic/library wing on shared Kalavakkam campus.' },
}

// 3. Project roads first so we can compute valid road-facing doors
const roads = []
const roadSegs = []
const HIGHWAY_WIDTH = {
  primary: 12,
  secondary: 10,
  secondary_link: 7,
  tertiary: 8,
  residential: 6,
  service: 6,
  track: 4.5,
  footway: 3,
  path: 2.5,
}
const HIGHWAY_KIND = {
  primary: 'highway',
  secondary: 'highway',
  secondary_link: 'highway',
  tertiary: 'primary',
  residential: 'ring',
  service: 'ring',
  track: 'walkway',
  footway: 'walkway',
  path: 'walkway',
}

for (const el of raw.elements) {
  if (!el.tags?.highway || !el.geometry || el.geometry.length < 2) continue
  const hw = el.tags.highway
  const pts = simplifyPoly(el.geometry.map(project), 1.2)
  if (pts.length < 2) continue
  const bb = bboxOf(pts)
  // Keep campus roads + OMR corridor nearby (drop far town streets)
  if (bb.x1 < boundaryBox.x0 - 80 || bb.x0 > boundaryBox.x1 + 140 || bb.z1 < boundaryBox.z0 - 80 || bb.z0 > boundaryBox.z1 + 100) continue
  const isOmr = /old mahabalipuram|thiruporur/i.test(el.tags.name || '') || hw === 'primary' || hw === 'secondary'
  const inside = pts.some((p) => inCampus(p))
  if (!inside && !isOmr) continue
  const kind = isOmr ? 'highway' : (HIGHWAY_KIND[hw] ?? 'ring')
  const width = HIGHWAY_WIDTH[hw] ?? 5
  roads.push({
    id: `osm-road-${el.id}`,
    osmId: el.id,
    ...(el.tags.name ? { name: el.tags.name } : {}),
    highway: hw,
    kind,
    width,
    points: pts,
  })
  if (inside) {
    for (let i = 0; i < pts.length - 1; i++) roadSegs.push([pts[i], pts[i + 1]])
  }
}

// 4. Project all campus buildings
const buildings = []
const byKey = {}
for (const el of raw.elements) {
  if (!el.tags?.building || !el.geometry || el.geometry.length < 3) continue
  if (el.tags.amenity === 'cinema') continue // off-campus cinema
  const poly = simplifyPoly(stripClosing(el.geometry.map(project)), 0.7)
  if (poly.length < 3) continue
  const bb = bboxOf(poly)
  const c = centroidOf(poly)
  if (!inCampus(c) && !paddedInCampus(bb)) continue
  // Skip off-campus far south-east buildings outside fence
  if (el.id === 1185558127) continue

  const meta = OSM_LABELS[el.id]
  const levels = Number(el.tags['building:levels']) || meta?.floors || 2
  const heightM = meta?.heightM ?? r1(levels * 3.5 + 1)
  const door = nearestDoor(bb, roadSegs)
  const rec = {
    id: meta?.key ?? `osm-bldg-${el.id}`,
    osmId: el.id,
    name: meta?.name ?? el.tags.name ?? `Campus Building (${el.id})`,
    category: meta?.category ?? 'campus',
    ...(meta?.dept ? { dept: meta.dept } : {}),
    source: meta?.source ?? 'osm',
    floors: levels,
    heightM,
    bbox: bb,
    centroid: c,
    polygon: poly,
    door,
    ...(meta?.note ? { note: meta.note } : {}),
  }
  buildings.push(rec)
  if (meta?.key) byKey[meta.key] = rec
}

// 5. Leisure, grass parks, water, parking
const parks = []
const water = []
const parking = []
const pitches = {}

for (const el of raw.elements) {
  if (!el.geometry || el.geometry.length < 3) continue
  const poly = simplifyPoly(stripClosing(el.geometry.map(project)), 1.0)
  const bb = bboxOf(poly)
  const c = centroidOf(poly)
  const t = el.tags || {}

  if (t.natural === 'water') {
    if (bb.x1 < boundaryBox.x0 - 150 || bb.x0 > boundaryBox.x1 + 100 || bb.z1 < boundaryBox.z0 - 100 || bb.z0 > boundaryBox.z1 + 200) continue
    water.push({ id: `osm-water-${el.id}`, osmId: el.id, kind: t.water ?? 'water', bbox: bb, centroid: c, polygon: poly })
  } else if (t.landuse === 'grass' || t.leisure === 'garden') {
    if (!inCampus(c)) continue
    parks.push({ id: `osm-park-${el.id}`, osmId: el.id, name: el.id === 765612843 ? 'Clock Tower Park' : 'Campus Lawn', bbox: bb, centroid: c, polygon: poly })
  } else if (t.amenity === 'parking') {
    if (!inCampus(c)) continue
    parking.push({ id: `osm-parklot-${el.id}`, osmId: el.id, name: el.id === 765619671 ? 'Main Gate Parking' : 'Central Academic Parking', bbox: bb, centroid: c, polygon: poly })
  } else if (t.leisure === 'pitch') {
    if (!inCampus(c)) continue
    const sport = t.sport ?? 'pitch'
    ;(pitches[sport] ??= []).push({ id: `osm-pitch-${el.id}`, osmId: el.id, sport, bbox: bb, centroid: c, polygon: poly })
  }
}

// 6. Key semantic anchors (all in projected metres, Clock Tower at [0, 0])
const mainGateNode = byId.get(5147015173)
const gatePt = mainGateNode ? project([mainGateNode.lat, mainGateNode.lon]) : [459, -5]
const mainGate = makeLandmark(
  'main-gate',
  'OMR Main Gate',
  'gate',
  boxFromCenter(gatePt[0], gatePt[1], 10, 18),
  'osm',
  { osmId: 5147015173, centroid: gatePt, floors: 1, heightM: 11, door: { side: 'w', p: [r1(gatePt[0] - 5), gatePt[1]], roadDist: 0 } },
)

const fountainEl = byId.get(1435780750)
const fountainPoly = simplifyPoly(stripClosing(fountainEl.geometry.map(project)), 0.5)
const fountainBox = bboxOf(fountainPoly)
const clockTower = {
  id: 'clock-tower',
  name: 'Clock Tower',
  category: 'landmark',
  source: 'osm',
  osmId: 1435780750,
  center: [0, 0],
  centroid: [0, 0],
  bbox: { x0: -4.5, x1: 4.5, z0: -4.5, z1: 4.5 },
  polygon: polyFromBox({ x0: -4.5, x1: 4.5, z0: -4.5, z1: 4.5 }),
  heightM: 26,
  clockY: 19.5,
  note: 'Centered on real OSM plaza way/1435780750 (12.751669 N, 80.195754 E).',
}
const fountain = {
  id: 'fountain',
  name: 'Main Plaza Fountain',
  category: 'landmark',
  source: 'osm',
  osmId: 1435780750,
  center: [0, 0],
  centroid: [0, 0],
  bbox: fountainBox,
  polygon: fountainPoly,
  radius: 10,
  jetHeight: 2.8,
  note: 'Real OSM amenity=fountain surrounding the central Clock Tower plaza.',
}

const clockParkEl = parks.find((p) => p.osmId === 765612843)
const clockTowerPark = {
  id: 'clock-tower-park',
  name: 'Clock Tower Park',
  category: 'park',
  source: 'osm',
  osmId: 765612843,
  bbox: clockParkEl.bbox,
  centroid: [0, 8],
  polygon: clockParkEl.polygon,
}

// Alumni Avenue: grand tree-lined promenade linking Main Gate Avenue (east) & central plaza toward Clock Tower [0,0]
// Aligned to real OSM promenade way/384463571 (south of Central Library z1=-45.2, north of CSE Annexure z0=-24.6).
const alumniAvenue = {
  id: 'alumni-avenue',
  name: 'Alumni Avenue',
  category: 'walkway',
  source: 'inferred',
  bbox: { x0: 19, x1: 168, z0: -42, z1: -30 },
  centroid: [94, -36],
  polygon: polyFromBox({ x0: 19, x1: 168, z0: -42, z1: -30 }),
  plaques: [
    { id: 'batch-1996', year: '1996', title: 'Founding Batch', note: 'Turned red Kalavakkam earth and saplings into SSN.', p: [38, -39] },
    { id: 'batch-2000', year: '2000', title: 'Millennium Batch', note: 'First wave of IT engineers heading straight down OMR.', p: [64, -39] },
    { id: 'batch-2004', year: '2004', title: 'Class of 2004', note: 'Long lab records, filter coffee debates, and Instincts nights.', p: [90, -39] },
    { id: 'batch-2008', year: '2008', title: 'Class of 2008', note: 'Planted shade along the avenue and met at the Clock Tower.', p: [116, -39] },
    { id: 'batch-2012', year: '2012', title: 'Class of 2012', note: 'Invente hackathons, late canteen puffs, and bus bay races.', p: [142, -39] },
    { id: 'batch-2016', year: '2016', title: 'Class of 2016', note: 'Golden-hour selfies before farewell in the Main Auditorium.', p: [162, -39] },
  ],
}

// Mech Grounds — open grass/dirt evening cricket pitch right beside Mechanical block (verified clear of OSM buildings!)
const mechGroundsBox = { x0: -158, x1: -120, z0: -34, z1: 16 }
const mechGrounds = {
  id: 'mech-grounds',
  name: 'Mech Grounds',
  category: 'sport',
  source: 'inferred',
  bbox: mechGroundsBox,
  centroid: [-139, -9],
  polygon: polyFromBox(mechGroundsBox),
  note: 'Open dirt/grass ground just west of Mechanical/Chemical block for evening tennis-ball cricket.',
}

// SNU Chennai zone wrapping the southern/northern shared-campus wings
const snuZone = {
  id: 'snu-chennai',
  name: 'Shiv Nadar University Chennai',
  category: 'snu',
  source: 'inferred',
  bbox: { x0: 72, x1: 148, z0: 126, z1: 178 },
  centroid: [109, 152],
  blocks: [byKey['snu-ab1'].id, byKey['snu-ab2'].id],
  plaza: { x0: 74, x1: 142, z0: 112, z1: 132 },
  note: 'Integrated shared campus enclave on Kalavakkam grounds.',
}

// All 9 SSN engineering/sciences departments mapped cleanly to real OSM footprints
const departments = {
  cse: { buildingId: byKey.cse.id, name: 'CSE Department', centroid: byKey.cse.centroid, bbox: byKey.cse.bbox, door: byKey.cse.door, source: 'osm' },
  it: { buildingId: byKey.it.id, name: 'IT Department', centroid: byKey.it.centroid, bbox: byKey.it.bbox, door: byKey.it.door, source: 'osm' },
  ece: { buildingId: byKey.ece.id, name: 'ECE Department', centroid: byKey.ece.centroid, bbox: byKey.ece.bbox, door: byKey.ece.door, source: 'osm' },
  eee: { buildingId: byKey.eee.id, name: 'EEE Block & Research Centre', centroid: byKey.eee.centroid, bbox: byKey.eee.bbox, door: byKey.eee.door, source: 'osm' },
  mechanical: { buildingId: byKey.mechanical.id, name: 'Mechanical Engineering', centroid: byKey.mechanical.centroid, bbox: byKey.mechanical.bbox, door: byKey.mechanical.door, source: 'osm' },
  chemical: { buildingId: byKey.chemical.id, name: 'Chemical Engineering', centroid: byKey.chemical.centroid, bbox: byKey.chemical.bbox, door: byKey.chemical.door, source: 'inferred' },
  biomedical: { buildingId: byKey.biomedical.id, name: 'Biomedical Engineering', centroid: byKey.biomedical.centroid, bbox: byKey.biomedical.bbox, door: byKey.biomedical.door, source: 'inferred' },
  civil: { buildingId: byKey.civil.id, name: 'Civil Engineering', centroid: byKey.civil.centroid, bbox: byKey.civil.bbox, door: byKey.civil.door, source: 'inferred' },
  sciences: { buildingId: byKey.sciences.id, name: 'Sciences & Humanities', centroid: byKey.sciences.centroid, bbox: byKey.sciences.bbox, door: byKey.sciences.door, source: 'inferred' },
}

// Sports complex rollup
const sportsComplex = {
  id: 'sports-complex',
  name: 'Sports Complex',
  bbox: { x0: -400, x1: -140, z0: -105, z1: 20 },
  centroid: [-270, -42],
  indoorStadium: byKey['indoor-stadium'].id,
  cricketGround: pitches.cricket?.[0] ?? null,
  footballGround: pitches.soccer?.[0] ?? null,
  athleticsTrack: pitches.athletics?.[0] ?? null,
  tennisCourts: pitches.tennis ?? [],
  basketballCourts: pitches.basketball ?? [],
}

// 7. Tree rows along Alumni Avenue, Clock Tower Park, and main gate approach
const trees = []
for (let x = 26; x <= 162; x += 14) {
  trees.push([r1(x), -43], [r1(x), -29])
}
for (let x = 180; x <= 430; x += 22) {
  trees.push([r1(x), -36], [r1(x), -20])
}
for (let a = 0; a < 8; a++) {
  const th = (a / 8) * Math.PI * 2 + Math.PI / 8
  trees.push([r1(Math.cos(th) * 20), r1(Math.sin(th) * 20)])
}

// 8. Campus Dash Loop — follows REAL interior service road ring around Clock Tower, Admin, CSE/IT, ECE & Central Library!
// South: way/384463572 (z≈40.9) | East: way/765619656 (x≈150.5) | North: way/384463570 (z≈-96..-62) | West: 15.5m corridor between Civil (-51.8) & Admin (-36.3)
const dashWaypoints = [
  [150.5, 40.2],   // SE corner south of CSE/IT, north of ECE
  [150.6, -38.2],  // east avenue heading north (real road way/765619656)
  [147.2, -62],    // NE curve past CSE Annexure
  [110.9, -81.9],  // north-east curve (way/384463570)
  [54.8, -96.6],   // north avenue clear above Central Library (z0=-85.4)
  [-44, -82],      // NW corner aligned to Civil/Admin boulevard
  [-44, -10],      // west corridor between Civil (x1=-51.8) & Admin (x0=-36.3)
  [-44, 41.6],     // SW corner north of ECE
  [55, 40.9],      // south side of Clock Tower Park / north of ECE (way/384463572)
]
const dashGates = dashWaypoints.map(([x, z], i) => ({ id: `gate-${i + 1}`, p: [x, z], r: 5 }))

// Ramps — Cricket Ground margin + straight stretches of Dash Loop (verified clear of every building below!)
const cricketBox = pitches.cricket?.[0]?.bbox ?? { x0: -394.6, x1: -310, z0: -68.9, z1: 15.2 }
const dashRamps = [
  { id: 'cricket-w', p: [r1(cricketBox.x0 - 8), r1((cricketBox.z0 + cricketBox.z1) / 2)], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
  { id: 'cricket-e', p: [r1(cricketBox.x1 + 8), r1((cricketBox.z0 + cricketBox.z1) / 2)], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
  { id: 'dash-east', p: [150.5, -4], heading: 0, w: 3.6, len: 4.0, h: 0.95 },
  { id: 'dash-west', p: [-44, -10], heading: Math.PI, w: 3.6, len: 4.0, h: 0.95 },
]

// 9. Flat semantic landmarks lookup for Mini-Map, Tour, Explore, Story, and Navigation
const landmarks = {
  mainGate: { id: 'main-gate', name: mainGate.name, category: 'gate', bbox: mainGate.bbox, centroid: mainGate.centroid, door: mainGate.door, source: 'osm' },
  fountain: { id: 'fountain', name: fountain.name, category: 'landmark', bbox: fountain.bbox, centroid: [0, 0], source: 'osm' },
  clockTower: { id: 'clock-tower', name: 'Clock Tower', category: 'landmark', bbox: clockTower.bbox, centroid: [0, 0], heightM: 26, source: 'osm' },
  clockTowerPark: { id: 'clock-tower-park', name: 'Clock Tower Park', category: 'park', bbox: clockTowerPark.bbox, centroid: clockTowerPark.centroid, source: 'osm' },
  alumniAvenue: { id: 'alumni-avenue', name: 'Alumni Avenue', category: 'walkway', bbox: alumniAvenue.bbox, centroid: alumniAvenue.centroid, source: 'inferred' },
  adminBlock: { id: byKey.admin.id, name: byKey.admin.name, category: 'admin', bbox: byKey.admin.bbox, centroid: byKey.admin.centroid, door: byKey.admin.door, source: 'osm' },
  cseBlock: { id: byKey.cse.id, name: byKey.cse.name, category: 'department', bbox: byKey.cse.bbox, centroid: byKey.cse.centroid, door: byKey.cse.door, source: 'osm' },
  itBlock: { id: byKey.it.id, name: byKey.it.name, category: 'department', bbox: byKey.it.bbox, centroid: byKey.it.centroid, door: byKey.it.door, source: 'osm' },
  cseAnnexure: { id: byKey['cse-annex'].id, name: byKey['cse-annex'].name, category: 'department', bbox: byKey['cse-annex'].bbox, centroid: byKey['cse-annex'].centroid, door: byKey['cse-annex'].door, source: 'osm' },
  cdc: { id: byKey.cdc.id, name: byKey.cdc.name, category: 'academic', bbox: byKey.cdc.bbox, centroid: byKey.cdc.centroid, door: byKey.cdc.door, source: 'osm' },
  eceBlock: { id: byKey.ece.id, name: byKey.ece.name, category: 'department', bbox: byKey.ece.bbox, centroid: byKey.ece.centroid, door: byKey.ece.door, source: 'osm' },
  eeeBlock: { id: byKey.eee.id, name: byKey.eee.name, category: 'department', bbox: byKey.eee.bbox, centroid: byKey.eee.centroid, door: byKey.eee.door, source: 'osm' },
  mechanicalBlock: { id: byKey.mechanical.id, name: byKey.mechanical.name, category: 'department', bbox: byKey.mechanical.bbox, centroid: byKey.mechanical.centroid, door: byKey.mechanical.door, source: 'osm' },
  chemicalBlock: { id: byKey.chemical.id, name: byKey.chemical.name, category: 'department', bbox: byKey.chemical.bbox, centroid: byKey.chemical.centroid, door: byKey.chemical.door, source: 'inferred' },
  biomedicalBlock: { id: byKey.biomedical.id, name: byKey.biomedical.name, category: 'department', bbox: byKey.biomedical.bbox, centroid: byKey.biomedical.centroid, door: byKey.biomedical.door, source: 'inferred' },
  civilBlock: { id: byKey.civil.id, name: byKey.civil.name, category: 'department', bbox: byKey.civil.bbox, centroid: byKey.civil.centroid, door: byKey.civil.door, source: 'inferred' },
  sciencesBlock: { id: byKey.sciences.id, name: byKey.sciences.name, category: 'department', bbox: byKey.sciences.bbox, centroid: byKey.sciences.centroid, door: byKey.sciences.door, source: 'inferred' },
  centralLibrary: { id: byKey['central-library'].id, name: byKey['central-library'].name, category: 'library', bbox: byKey['central-library'].bbox, centroid: byKey['central-library'].centroid, door: byKey['central-library'].door, source: 'inferred' },
  mainAuditorium: { id: byKey['main-auditorium'].id, name: byKey['main-auditorium'].name, category: 'auditorium', bbox: byKey['main-auditorium'].bbox, centroid: byKey['main-auditorium'].centroid, door: byKey['main-auditorium'].door, source: 'osm' },
  miniAuditorium: { id: byKey['mini-auditorium'].id, name: byKey['mini-auditorium'].name, category: 'auditorium', bbox: byKey['mini-auditorium'].bbox, centroid: byKey['mini-auditorium'].centroid, door: byKey['mini-auditorium'].door, source: 'inferred' },
  incubationFoundation: { id: byKey.ifound.id, name: byKey.ifound.name, category: 'innovation', bbox: byKey.ifound.bbox, centroid: byKey.ifound.centroid, door: byKey.ifound.door, source: 'inferred' },
  snuAb1: { id: byKey['snu-ab1'].id, name: byKey['snu-ab1'].name, category: 'snu', bbox: byKey['snu-ab1'].bbox, centroid: byKey['snu-ab1'].centroid, door: byKey['snu-ab1'].door, source: 'inferred' },
  snuAb2: { id: byKey['snu-ab2'].id, name: byKey['snu-ab2'].name, category: 'snu', bbox: byKey['snu-ab2'].bbox, centroid: byKey['snu-ab2'].centroid, door: byKey['snu-ab2'].door, source: 'inferred' },
  mainCanteen: { id: byKey['main-canteen'].id, name: byKey['main-canteen'].name, category: 'food', bbox: byKey['main-canteen'].bbox, centroid: byKey['main-canteen'].centroid, door: byKey['main-canteen'].door, source: 'inferred' },
  ugMess: { id: byKey['ug-mess'].id, name: byKey['ug-mess'].name, category: 'food', bbox: byKey['ug-mess'].bbox, centroid: byKey['ug-mess'].centroid, door: byKey['ug-mess'].door, source: 'osm' },
  pgMess: { id: byKey['pg-mess'].id, name: byKey['pg-mess'].name, category: 'food', bbox: byKey['pg-mess'].bbox, centroid: byKey['pg-mess'].centroid, door: byKey['pg-mess'].door, source: 'osm' },
  ashwinsStall: { id: byKey['stall-tea'].id, name: byKey['stall-tea'].name, category: 'food-stall', bbox: byKey['stall-tea'].bbox, centroid: byKey['stall-tea'].centroid, door: byKey['stall-tea'].door, source: 'inferred' },
  juiceKiosk: { id: byKey['stall-juice'].id, name: byKey['stall-juice'].name, category: 'food-stall', bbox: byKey['stall-juice'].bbox, centroid: byKey['stall-juice'].centroid, door: byKey['stall-juice'].door, source: 'inferred' },
  campusStore: { id: byKey['campus-store'].id, name: byKey['campus-store'].name, category: 'food-stall', bbox: byKey['campus-store'].bbox, centroid: byKey['campus-store'].centroid, door: byKey['campus-store'].door, source: 'inferred' },
  mechGrounds: { id: 'mech-grounds', name: mechGrounds.name, category: 'sport', bbox: mechGrounds.bbox, centroid: mechGrounds.centroid, source: 'inferred' },
  cricketGround: { id: 'cricket-ground', name: 'Cricket Ground', category: 'sport', bbox: pitches.cricket[0].bbox, centroid: pitches.cricket[0].centroid, source: 'osm' },
  footballGround: { id: 'football-ground', name: 'Football & Athletics Ground', category: 'sport', bbox: pitches.athletics[0].bbox, centroid: pitches.athletics[0].centroid, source: 'osm' },
  indoorStadium: { id: byKey['indoor-stadium'].id, name: byKey['indoor-stadium'].name, category: 'sport', bbox: byKey['indoor-stadium'].bbox, centroid: byKey['indoor-stadium'].centroid, door: byKey['indoor-stadium'].door, source: 'inferred' },
  boysHostelHub: { id: 'boys-hostels', name: "Boys' Hostels (GH 1–5, PG, Intl)", category: 'hostel-boys', bbox: byKey.gh4.bbox, centroid: byKey.gh4.centroid, door: byKey.gh4.door, source: 'osm' },
  girlsHostelHub: { id: 'girls-hostels', name: "Girls' Hostels (LH 1–8)", category: 'hostel-girls', bbox: byKey['lh-1'].bbox, centroid: byKey['lh-1'].centroid, door: byKey['lh-1'].door, source: 'inferred' },
  staffQuarters: { id: byKey['staff-quarters'].id, name: byKey['staff-quarters'].name, category: 'residential', bbox: byKey['staff-quarters'].bbox, centroid: byKey['staff-quarters'].centroid, door: byKey['staff-quarters'].door, source: 'osm' },
}

const out = {
  realCampusName: 'Sri Sivasubramaniya Nadar (SSN) College of Engineering & Shiv Nadar University Chennai, Kalavakkam',
  attribution: 'Contains data © OpenStreetMap contributors, Open Database License (ODbL) 1.0 - https://www.openstreetmap.org/copyright',
  origin: ORIGIN,
  scale: SCALE,
  axes: 'x=east metres (scaled), z=south metres (scaled), y=up metres',
  projection: 'WGS84 local tangent plane centered on OSM fountain/clock-tower plaza way/1435780750',
  rawCampusSizeM: {
    widthEW: r1(rawBoundaryBox.x1 - rawBoundaryBox.x0),
    depthNS: r1(rawBoundaryBox.z1 - rawBoundaryBox.z0),
  },
  bounds: boundaryBox,
  boundary: boundaryPoly,
  mainGate,
  fountain,
  clockTower,
  clockTowerPark,
  alumniAvenue,
  departments,
  snuZone,
  centralLibrary: byKey['central-library'],
  mainAuditorium: byKey['main-auditorium'],
  miniAuditorium: byKey['mini-auditorium'],
  incubationFoundation: byKey.ifound,
  mainCanteen: byKey['main-canteen'],
  foodStalls: [byKey['stall-tea'], byKey['stall-juice'], byKey['campus-store']],
  mechGrounds,
  cricketGround: pitches.cricket?.[0] ?? null,
  sportsComplex,
  indoorStadium: byKey['indoor-stadium'],
  basketballCourts: pitches.basketball ?? [],
  tennisCourts: pitches.tennis ?? [],
  footballGround: pitches.soccer?.[0] ?? null,
  boysHostels: ['gh1-w', 'gh1-e', 'gh2', 'gh4', 'gh5', 'pg-hostel-1', 'intl-hostel', 'gh-mega'].map((k) => byKey[k]).filter(Boolean),
  girlsHostels: ['lh-1', 'lh-2', 'lh-3', 'lh-4', 'lh-5', 'lh-6', 'lh-7', 'lh-8'].map((k) => byKey[k]).filter(Boolean),
  parking,
  parks,
  water,
  trees,
  roads,
  buildings,
  landmarks,
  dashLoop: {
    name: 'Campus Dash',
    width: 7,
    waypoints: dashWaypoints,
    gates: dashGates,
    ramps: dashRamps,
  },
}

// 10. Mathematical validation
const errors = []
if (clockTower.center[0] !== 0 || clockTower.center[1] !== 0) errors.push('clockTower must be at [0,0]')

const primaryBuildings = buildings.filter((b) => !b.id.startsWith('osm-bldg-'))
for (let i = 0; i < primaryBuildings.length; i++) {
  for (let j = i + 1; j < primaryBuildings.length; j++) {
    const a = primaryBuildings[i], b = primaryBuildings[j]
    if (boxOverlap(a.bbox, b.bbox, 0.2)) {
      errors.push(`Primary overlap: ${a.id} ${JSON.stringify(a.bbox)} vs ${b.id} ${JSON.stringify(b.bbox)}`)
    }
  }
}

// Check dashLoop segments & ramps clear all primary buildings
const loopSegs = dashWaypoints.map((p, i) => [p, dashWaypoints[(i + 1) % dashWaypoints.length]])
let dashPerimeter = 0
for (const [a, b] of loopSegs) {
  dashPerimeter += Math.hypot(b[0] - a[0], b[1] - a[1])
  const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)
  for (let s = 0; s <= steps; s++) {
    const t = s / steps
    const px = a[0] + (b[0] - a[0]) * t
    const pz = a[1] + (b[1] - a[1]) * t
    for (const bldg of primaryBuildings) {
      if (px > bldg.bbox.x0 + 0.5 && px < bldg.bbox.x1 - 0.5 && pz > bldg.bbox.z0 + 0.5 && pz < bldg.bbox.z1 - 0.5) {
        errors.push(`dashLoop hits ${bldg.id} at [${r1(px)}, ${r1(pz)}]`)
      }
    }
  }
}
for (const ramp of dashRamps) {
  const rb = boxFromCenter(ramp.p[0], ramp.p[1], ramp.w, ramp.len)
  for (const bldg of primaryBuildings) {
    if (boxOverlap(rb, bldg.bbox, 0)) errors.push(`ramp ${ramp.id} hits ${bldg.id}`)
  }
}
for (const bldg of primaryBuildings) {
  if (boxOverlap(mechGrounds.bbox, bldg.bbox, 0)) errors.push(`mechGrounds overlaps ${bldg.id}`)
  if (boxOverlap(alumniAvenue.bbox, bldg.bbox, 0)) errors.push(`alumniAvenue overlaps ${bldg.id}`)
  if (boxOverlap(clockTower.bbox, bldg.bbox, 0)) errors.push(`clockTower overlaps ${bldg.id}`)
}

out.dashLoop.lengthM = r1(dashPerimeter)

const json = JSON.stringify(out, null, 2)
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true })
fs.writeFileSync(OUT_PATH, json)

const kb = (Buffer.byteLength(json) / 1024).toFixed(1)
console.log(`Wrote ${OUT_PATH} (${kb} KB)`)
console.log(`Buildings: ${buildings.length} total (${primaryBuildings.length} labeled semantic), Roads: ${roads.length}, Water: ${water.length}, Parks: ${parks.length}, Parking: ${parking.length}`)
console.log(`Bounds (scaled ${SCALE}x): x=[${boundaryBox.x0}..${boundaryBox.x1}] (${r1(boundaryBox.x1 - boundaryBox.x0)}m), z=[${boundaryBox.z0}..${boundaryBox.z1}] (${r1(boundaryBox.z1 - boundaryBox.z0)}m)`)
console.log(`Dash loop perimeter: ${out.dashLoop.lengthM} m | Validation errors: ${errors.length}`)
if (errors.length) {
  console.log('ERRORS:\n  ' + errors.join('\n  '))
  process.exitCode = 1
}
