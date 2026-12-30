# SSN Campus World & SNU Chennai — Real-World Map Geometry

Data: `src/data/ssnRealMap.json` (generated reproducibly by `scripts/fetch-ssn-osm.mjs` from `docs/research/ssn-osm-raw.json` and exported to `docs/research/campus.geo.json` + `public/campus-outlines.json` via `scripts/outlines.mjs`).

## Verified Real-World Coordinates

- **Origin (Clock Tower & central fountain plaza `way/1435780750`):** `12.751669° N, 80.195754° E` (Kalavakkam, OMR, near Thiruporur — OSM `way/128920944`).
- **Axes:** local metres, `x` = east, `z` = south, `y` = up (`heading = 0` looks north `-z`).
- **Scale:** uniform `0.55` (raw `1706 × 822 m` → playable `938.3 × 452 m`, `x ∈ [-439.2, 499.1]`, `z ∈ [-247, 205]`).
- **Map viewport (`MAP_VIEW`):** `970 × 485 m` (`x ∈ [-455, 515]`, `z ∈ [-265, 220]`, exact `2:1` aspect ratio).

## Extracted Features

- **56 real OSM building footprints** (`18` enterable core buildings covering all 9 SSN departments, SNU Chennai AB1, circular Central Library, Main & Mini Auditoria, iFound, Main Canteen, Boys' & Girls' Hostels, and Indoor Stadium + `38` extruded polygon shells with colliders & signs).
- **42 curved road/walkway splines**, including **OMR Highway** running along the east edge (`x ≈ 485`) and the **East Main Gate** (`[461.6, -4.4]`, spawn `[446, 0.15, -4.4]` heading west).
- **2 real Kalavakkam lakes/reservoirs**, **3 parks** (incl. Clock Tower Park), **2 parking lots**, and **7 sports pitches** + **Mech Grounds** (`[-158..-120, -34..16]`).
- **Campus Dash Loop:** `619.8 m` counterclockwise loop along real OSM campus roads with 9 gates, 4 ramps (`cricket-w`, `cricket-e`, `dash-east`, `dash-west`), and 18 canteen puffs & chai pickups.

## Attribution & Licence

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Unofficial fan-made alumni project — not a survey or official campus map.
