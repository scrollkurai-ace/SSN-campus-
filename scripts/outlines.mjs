// Writes public/campus-outlines.json directly from real-world projected OSM data in src/data/ssnRealMap.json.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const src = JSON.parse(readFileSync(new URL('src/data/ssnRealMap.json', root), 'utf8'))

const out = {
  title: 'SSN College of Engineering & SNU Chennai (Kalavakkam) outlines — SSN Campus World',
  licence: 'Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/',
  attribution: src.attribution,
  accuracy: 'Projected from OpenStreetMap at uniform scale 0.55 around Clock Tower [0, 0]. Not a survey.',
  origin: src.origin,
  scale: src.scale,
  axes: src.axes,
  boundary: src.boundary,
  gates: [{ id: src.mainGate.id, position: src.mainGate.centroid }],
  buildings: src.buildings.map((b) => ({
    id: b.id,
    name: b.name,
    footprint: b.polygon,
    floors: b.floors,
    heightM: b.heightM,
    confidence: b.source === 'osm' ? 'confirmed' : 'inferred',
  })),
  roads: src.roads.map((r) => ({ id: r.id, kind: r.kind, width: r.width, points: r.points })),
  areas: [
    ...src.parks.map((p) => ({ id: p.id, kind: 'park', polygon: p.polygon, confidence: 'confirmed', surface: 'grass' })),
    ...src.water.map((w) => ({ id: w.id, kind: 'water', polygon: w.polygon, confidence: 'confirmed', surface: 'water' })),
  ],
  trees: { count: src.trees.length },
}
writeFileSync(new URL('docs/research/campus.geo.json', root), JSON.stringify(out))
writeFileSync(new URL('public/campus-outlines.json', root), JSON.stringify(out))
