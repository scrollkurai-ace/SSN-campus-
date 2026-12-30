# SSN Campus World — Codebase Audit & Migration Map

Source repo: `c:\Users\Ragu\Downloads\SSN campus\ru-campus-walk-main` (329 files excluding `node_modules`/`dist`, no `.git`).  
Target: **SSN Campus World** — SSN College of Engineering, Kalavakkam, OMR, Chennai (`12.8403° N, 80.1542° E`, Alumni Edition).  
Engine axes: metres, `x = east`, `z = south`, `y = up`, `heading = 0` looks north (`-z`), `E = -π/2`, `W = +π/2`, `S = π`.

> **Key architectural takeaway:** Every file under `src/interiors/` (81 files) hardcodes Rishihood's world coordinates (`-59.7`, `131.4`, `78.25`, etc.) and bespoke room geometry (Pushpa Devi podium under R1, Ashok Goel Library hanging stair, Wall of Failures, Learners Arena pool cut-out). Do **not** patch those 81 files in place — replace them with a clean, parameterized `src/interiors/ssn/` suite derived directly from `src/world/ssnLandmarks.ts` + `src/world/buildings.ts`.

---

## 1. Rishihood Leftover Scan Summary

Case-insensitive scan across all text files (excluding `package-lock.json`, `campus.geo.json`, `campus-outlines.json`, images, `node_modules`):

| Area | Top hotspot files (match count) | Dominant leftover terms |
|---|---|---|
| `src/ui/` | `game.css` (418 — mostly `.ru-*` class prefix), `base.css` (1) | `.ru-*`, `#a5523f` terracotta, `#c3202f` red, `gate.webp` |
| `src/world/` | `rooms.ts` (28), `residential/r1.ts` (22), `buildings.ts` (17), `residential/layout.ts` (16), `site/Signs.tsx` (11), `nearInteriors.ts` (9), `Residential.tsx` (7), `site/DamruFest.tsx` (5), `site/gates.ts` (5), `residential/build.ts` (5), `residential/slab.ts` (5) | `block-sw/se/ne`, `tower-*`, `sports-block`, `new-tower`, `R1`, `Pushpa Devi`, `Ashok Goel`, `Learners Arena`, `Chai Adda`, `Damru`, `Miyawaki`, `Gate 1/2`, `Rishihood` |
| `src/interiors/` | `hostel/storey.ts` (15), `blockA/upperHall.ts` (14), `hostel/rooms.ts` (14), `hostel/plan.ts` (9), `dining/plan.ts` (6), `hostel/Hostel.tsx` (5), `blockA/firstBuild.ts` (4), `blockBC/libraryArt.ts` (3), `blockBC/buildLobby.ts` (3) | `Rishihood University`, `Ashok Goel Library`, `RESIDENCY-1`, `LEARNERS ARENA`, `LEARNERS LOUNGE`, `DAMRU`, `Pushpa Devi`, `Chai Adda`, `Maheshwara Sutras` |
| `src/game/` | `ui/Start.tsx` (23), `ui/Minis.tsx` (23), `ui/Journal.tsx` (17), `ui/Hud.tsx` (16), `data/places.ts` (15), `data/quests.ts` (15), `ui/Small.tsx` (15), `ui/Ride.tsx` (15), `ui/Options.tsx` (14), `ui/MapPanel.tsx` (13), `dialogue.ts` (12), `data/npcs.ts` (9), `data/tour.ts` (7), `data/collectibles.ts` (7), `explore.ts` (6), `data/clans.ts` (5), `data/badges.ts` (5) | `Rishihood`, `Damru`, `Samosa Lap`, `Kulhad`, `Miyawaki`, `Pushpa Devi`, `Ashok Goel`, `Chai Adda`, `Panini`/`Ashtadhyayi`, `Chola/Maratha/Vijaya/Rajputana`, `Best guess`, `ru-*`, `ru-campus-game` |
| `src/env/` | `sun.ts` (2), `audio.ts` (highway comment/X), `schedule.ts` (illustrative note) | `LATITUDE = 28.98`, `LONGITUDE = 77.09`, `HIGHWAY_X = -300` (NH-44 west) |
| `src/state/` | `store.ts` (1) | `name: 'ru-campus-save'` |
| `src/kit/` | `props.ts` (1 comment at L657) | `Miyawaki bed` comment (note: `r1` hits in `limb()` are radius params) |
| `tests/` | `residential.test.ts` (26), `world.contract.test.ts` (16), `game.world.test.ts` (11), `living.test.ts` (8), `device.test.ts` (8), `site.corrections.test.ts` (6), `game.explore.test.ts` (5), `game.rules.test.ts` (4), `game.map.test.ts` (3), `site.walk.test.ts` (3), `academic.test.ts` (2), `store.test.ts` (2), `interiors.test.ts` (2), `env.sun.test.ts` (1), `game.ride.test.ts` (1) | Hardcoded Rishihood building IDs, room IDs, Sonipat sun assertions, `ru-campus-save`/`ru-campus-game`, `explore/*.jpg` |
| Root / docs / scripts | `index.html` (3), `README.md` (7), `package.json` (`"name": "ru-3d"`), `scripts/outlines.mjs` (1), `docs/research/map.md` (17), `docs/OPEN-QUESTIONS.md` (4), `CONTRIBUTING.md` (3), `.github/*` (3) | `Rishihood`, `Sonipat`, `ru-campus-walk`, `28.984, 77.0906` |

> **Keep attribution:** Retain `sshivanshg` attribution link (`https://github.com/sshivanshg`) in the footer of `src/game/ui/Start.tsx` as requested.  
> **Watch `window.ru`:** `src/dev/probe.tsx` exposes `window.ru` (dev-only). Optional rename or keep for compatibility.

---

## 2. File-by-File Inventory

### A. Engine Files to KEEP Intact (Minimal Targeted Tweaks Only)

- **`src/state/` (4 files)**
  - `device.ts`, `lazyPart.ts`, `loading.ts`: **KEEP as-is.**
  - `store.ts`: **TWEAK** — change persist key `'ru-campus-save'` → `'ssn-campus-save'` (update default `avatar.top` from crimson `#b3262e` to SSN Blue `#0b3d91` if desired; note `Runtime.tsx` tab-sync keys must match).
- **`src/kit/` (11 files)**
  - `batch.ts`, `components.tsx`, `facade.ts`, `Gallery.tsx`, `index.ts`, `materials.ts`, `parts.ts`, `surfaces.ts`, `textures.ts`, `textures.worker.ts`: **KEEP as-is.** (Reuse `Batch`, `court`, `Door`, `doorFrame`, `Flagpole`, `Props`, `railing`, `stairs`, `wall`, `windowUnit`, `jali`, `slab`, `SkipFine`, etc.)
  - `props.ts`: **TWEAK (comment only)** — L657 `"for the Miyawaki bed"` → `"for Alumni Avenue and park beds"`. (Optional: add clock-face / palm density tweaks if needed.)
- **`src/player/` (17 files)**
  - All files (`Avatar.tsx`, `avatarRig.ts`, `Bicycle.tsx`, `camera.ts`, `drive.ts`, `index.ts`, `input.ts`, `interaction.ts`, `logic.ts`, `meshBuilder.ts`, `motor.ts`, `player.css`, `Player.tsx`, `pose.ts`, `state.ts`, `TouchControls.tsx`, `Vehicles.tsx`): **KEEP as-is.** (`setFloorCheck`, `setDriveCheck`, `mountBicycle`, `Scooter`, `Bicycle`, `sitAt`, `teleport`, `suspendPlayerCamera` are campus-agnostic.)
- **`src/stage/` (7 files)**
  - All files (`Curtain.tsx`, `index.ts`, `RoomLight.tsx`, `roomPlace.ts`, `Stage.tsx`, `Sync.tsx`, `zones.ts`): **KEEP as-is.** (`camera.far: 1200` already fits the 320 × 364 m SSN campus + 800 m horizon ring.)
- **`src/env/` (19 files)**
  - Most files (`atmosphere.ts`, `driver.ts`, `Environment.tsx`, `envState.ts`, `index.ts`, `PostEffects.tsx`, `PostEffectsHigh.tsx`, `quality.ts`, `Rain.tsx`, `roomField.ts`, `roomProbe.ts`, `roomShader.ts`, `starCatalog.ts`, `SunLight.tsx`): **KEEP as-is.**
  - `sun.ts`: **EDIT** — `LATITUDE = 12.8403`, `LONGITUDE = 80.1542` (Kalavakkam, OMR, Chennai). Update comment (`IST 82.5° E → solar noon ~9.4 min late`, South-Indian seasons: mild winter, hot summer, NE/SW monsoon). Note: at `12.84° N`, summer noon sun passes slightly **north** of zenith!
  - `audio.ts`: **EDIT** — NH-44 ran north-south west of campus (`HIGHWAY_X = -300`); **OMR runs east-west south of campus**! Replace `HIGHWAY_X = -300` with `OMR_Z = 198` and measure distance via `Math.abs(env.eyeZ - OMR_Z)` and stereo pan along `sin(env.viewAzimuth)`. (Check `envState.ts` has `eyeZ` before editing — otherwise add `eyeZ` or keep distance formula cleanly using `env.eyeZ` / `playerPose`.) Update bird/koel comments to Chennai coastal birds (myna, sparrow, bulbul, crow, koel).
  - `schedule.ts`: **KEEP** logic; optionally refine `SCHEDULE_NOTE` & labels for SSN campus rhythm (e.g., `'Break / Tea'` instead of generic).
  - `grade.ts`: **KEEP** (optionally tune `balance`/`saturation` slightly warmer/crisper for bright Chennai sunlight).
  - `Sky.tsx`: **KEEP** (already imports `LATITUDE` from `./sun` so star sphere rotation updates automatically!).
- **`src/main.tsx`, `src/App.tsx`, `src/types.ts`**: **KEEP as-is.** (Preserve dynamic imports `./world` and `./stage` — `vite.config.ts` `askEarly()` expects chunks matching `/^(world|stage)-/`!)
- **`src/dev/` (5 files)**: **KEEP as-is** (`probe.tsx` optional `window.ru` keep for dev tooling; update only if desired).

---

### B. 3D World, Buildings, Meshes, Terrain & Interiors (`src/world/**`, `src/interiors/**`)

#### `src/world/` (51 files)
- **NEW single source of truth:** `src/world/ssnLandmarks.ts` (full design in Section 3 below) — defines campus `BOUNDARY`, `OMR_GATE`, `SPAWN`, `FOUNTAIN`, `ALUMNI_AVENUE` + 6 batch plaques, `CLOCK_TOWER`, `CLOCK_TOWER_PARK`, `OAT_STAGE`, `INVENTE_BOOTHS`, `SPORTS_ZONES` (`CRICKET_OVAL`, `BASKETBALL_COURTS`, `TENNIS_VOLLEY_PAD`), `PARKING_LOT`, `SIDE_STALLS` (`ASHWINS_KIOSK`, `TEA_KIOSK`), `RING_ROAD`, `RAMPS`, `OUTDOOR_STANDS`, and building footprints/specs.
- **Core contract files (REFACTOR to consume `ssnLandmarks.ts`):**
  - `src/world/buildings.ts`: Replace `BLOCK_A..ARENA`, `NEW_TOWER`, `DRIVE_STRIP`, `BRIDGES`, `PODIUM`, `POOL` with the 12 SSN `Building` contracts (`CSE_IT_BLOCK`, `ECE_EEE_BLOCK`, `MECH_CIVIL_BLOCK`, `CHEM_BIO_SCI_BLOCK`, `CENTRAL_LIBRARY`, `MAIN_AUDITORIUM`, `MINI_AUDITORIUM`, `IFOUND`, `MAIN_CANTEEN`, `BOYS_HOSTEL`, `GIRLS_HOSTEL`, `INDOOR_STADIUM`). Preserve `Box2`, `Side`, `DoorSpec`, `Glazing`, `Building`, `BASE = 0.15`, `WALL = 0.3`, `floorY`, `inner`.
  - `src/world/rooms.ts`: Replace `ROOMS`, `PASSAGES`, `INNER_DOORS`, `FLIGHTS`, `SUNK`, and `PLACES` with SSN rooms (all 9 departments represented across the 4 academic blocks, Central Library halls, Main & Mini Auditoria, iFound zones, Main Canteen, Boys' & Girls' Hostel lobbies/rooms, Indoor Stadium courts/gym) and **all outdoor `PLACES`** (`main-gate`, `fountain`, `alumni-avenue`, `clock-tower`, `oat`, `cse-it`, `ece-eee`, `mech-civil`, `chem-bio-sci`, `library`, `main-auditorium`, `mini-auditorium`, `ifound`, `main-canteen`, `ashwins`, `boys-hostel`, `girls-hostel`, `cricket-ground`, `basketball-courts`, `indoor-stadium`).
  - `src/world/nearInteriors.ts`: Rewire `INTERIORS` lazy-load registry to the new `src/interiors/ssn/*` modules (using `away()`, `door()`, `window()`, `within()` helpers intact).
  - `src/world/index.tsx`: `START` reads `PLACES.find((p) => p.id === 'main-gate')!` → `[0, BASE, 162]` (or `[0, 0, 162]` — see Section 3), `heading: 0` (north `-z`). Mounts `<Site />`, `<Academic />`, `<Residential />`, `<Interiors />`, `<Game />`.
  - `src/world/lift.ts`, `src/world/inView.ts`, `src/world/Later.tsx`, `src/world/Interiors.tsx`: **KEEP as-is.**
- **Site & grounds (`src/world/Site.tsx` + `src/world/site/` — 21 files):**
  - `site/data.ts`: Derive `BOUNDARY`, `SOUTH_WALL_Z = 172`, `GATE`, `ROADS` (8 m Campus Dash ring road, entrance roundabout, cross-promenades, OMR highway), `OUTER_ROADS` (OMR dual carriageway), `COURTS_PAD`, `BASKETBALL`, `CRICKET_OVAL`, `TENNIS_VOLLEY_PAD`, `PARKING`, `SHELLS` (gate cabins, Ashwin's/Tea kiosks, clock tower plinth, pavilion), `TREES` (lush coastal neem, gulmohar, rain trees, coconut palms flanking Alumni Avenue, Clock Tower Park, OMR wall, hostels).
  - `site/gates.ts`: Replace `buildGate2` / `buildGate1` with **Main OMR Entrance Gate** (grand sandstone + SSN-blue arch spanning `x ∈ [-13.5, 13.5]`, `z ∈ [166.5, 170.5]`, dual security cabins, bold `SSN COLLEGE OF ENGINEERING` lettering).
  - `site/structures.ts`: Replace Rishihood courtyard/fountain/red `#ApproachingRishihood` letters/football goals with:
    - **Entry Fountain** centered `(0, 142)` (circular tiered basin, animated jets wired in `Fountain.tsx`)
    - **Clock Tower** centered `(0, 24)` (`9 × 9 m` plinth, **26 m** white/SSN-blue shaft, 4 glowing clock faces at `y = 19.5 m`, domed spire + finial) + **Clock Tower Park** benches/planters
    - **Alumni Avenue** 6 interactive batch plaque pedestals (`1996, 2000, 2004, 2008, 2012, 2016` — interactive via `useInteractable` or `src/game/scene/SetPieces.tsx`)
    - **Cricket Ground** (`100 × 62 m` oval, `20 m` turf pitch, stumps, 30-yard circle, boundary rope, floodlights, small pavilion)
    - **Basketball Courts** (2 floodlit courts on `x ∈ [108, 148], z ∈ [22, 78]` + red/blue/white spectator bleachers)
    - **Tennis & Volleyball Pad** (`x ∈ [-148, -108], z ∈ [-48, 48]`)
    - **Ashwin's Kiosk & Tea Kiosk** (`x ∈ [66, 80]`, open-air dining benches & canopies)
  - `site/Fountain.tsx`: Update jet anchor to `(0, 142)` circular tiered nozzles (keep GPU particle shader).
  - `site/Signs.tsx`: Replace `rishihood university` / `MIYAWAKI FOREST` totems & board with **SSN Blue direction totems** + **Alumni Avenue plaque boards** + **OMR Welcome Sign**.
  - `site/DamruFest.tsx`: Refactor (or replace with `site/InstinctsFest.tsx` exporting `STAGE` and `buildFest`) → **Instincts Main Stage / OAT** centered at `(0, -50)` facing south `+z` + **Invente Tech Booths** along `x = ±20`, `z = -36, -28, -20` + colorful fest bunting over Clock Tower Park & Alumni Avenue.
  - `site/ramps.ts`: **KEEP logic** — reads `RAMPS` from `src/game/data/rides.ts`.
  - `site/Ground.tsx` & `site/surface.ts`: Update `groundColliders()` outer bounds from `[-150..150, -210..290]` to **`[-210..210, -240..230]`** (remove `POOL_PIT` cut-out unless Indoor Stadium builds a recessed pool; keep non-overlapping 40 m tiles so scooters never hop!), update `COURT_RECTS` to Clock Tower Park pad + Alumni Avenue pad, update `buildCourts()` to render **cricket pitch/oval + 2 basketball courts + tennis/volleyball**.
  - `site/layers.ts`: Rebuild layer priorities for SSN lawns, roads, Campus Dash ring road, Alumni Avenue pavers, Clock Tower Park plaza, OMR highway & median, parking bays, cricket outfield.
  - `site/walls.ts`: Perimeter wall runs around `[-160, 160] × [-192, 172]`, opening only at Main OMR Gate `x ∈ [-12, 12], z = 170` (plus shut service gates east/west/north).
  - `site/planting.ts`: Repopulate `TREES` (heavy palms/neem/gulmohar), `BICYCLES` stands (OMR Gate, Clock Tower Park, Boys' Hostel, Girls' Hostel, Indoor Stadium, Library), `lamps()`, `buildHedges()`, `farTrees()`.
  - `site/shells.ts`, `site/tower.ts`: Remove Rishihood `NEW_TOWER` (under-construction tower + crane) and Rishihood neighbor warehouses; replace with **Clock Tower** builder (in `tower.ts` or `structures.ts`) and distant **OMR IT corridor buildings** (clean simple glass silhouettes south of OMR `z > 235`)!
  - `site/parking.ts`: Move car/bus parking to `PARKING_LOT` (`x ∈ [-148, -108], z ∈ [64, 114]`).
  - `site/Horizon.tsx`, `site/Plants.tsx`, `site/nets.ts`, `site/letters.ts`, `site/partition.ts`, `site/build.ts`: **KEEP** (minor: tweak `Horizon.tsx` treeLine/fog color slightly for coastal Chennai greenery; `build.ts` drops `buildTower` or swaps to `buildClockTower`).
- **Academic & Residential Shells (`src/world/Academic.tsx`, `src/world/academic/*`, `src/world/Residential.tsx`, `src/world/residential/*`):**
  - Replace hardcoded Rishihood terracotta/jali slabs (`blockA.ts`, `blockB.ts`, `blockC.ts`, `bridges.ts`, `murals.ts`, `r1.ts`, `hostels.ts`, `arena.ts`, `chai.ts`, `layout.ts`, `reliefs.ts`) with clean **parameterized SSN shells** built from `Building` specs using `src/kit`:
    - `Academic.tsx`: Renders `CSE_IT_BLOCK`, `ECE_EEE_BLOCK`, `MECH_CIVIL_BLOCK`, `CHEM_BIO_SCI_BLOCK`, `CENTRAL_LIBRARY`, `MAIN_AUDITORIUM`, `MINI_AUDITORIUM`, `IFOUND` in SSN's signature **crisp cream/white plaster + SSN blue glass/accents + brick/sandstone trim + bold department facade lettering** (`CSE & IT`, `ECE & EEE`, `MECHANICAL & CIVIL`, `CHEM · BIOMED · SCIENCES`, `CENTRAL LIBRARY`, `MAIN AUDITORIUM`, `MINI AUDITORIUM`, `iFOUND INCUBATION`).
    - `Residential.tsx`: Renders `MAIN_CANTEEN`, `BOYS_HOSTEL`, `GIRLS_HOSTEL`, `INDOOR_STADIUM`, plus open-air `ASHWINS_KIOSK` & `TEA_KIOSK` signboards.
    - Keep `Doors.tsx`, `Entrances.tsx`, `parts.ts`, `letters.ts`, `build.ts` helpers (parameterized by `Building` & `DoorSpec`).

#### `src/interiors/` (81 files) — Recommended Clean Refactor
- **DELETE / REPLACE** Rishihood-specific trees:
  - `src/interiors/blockA/` (26 files — mess, Wall of Failures, A 103, studios, upper hall)
  - `src/interiors/blockBC/` (22 files — Ashok Goel Library, sutras, Block C orange room, auditorium)
  - `src/interiors/living/` (32 files — Pushpa Devi dining, R1/Old/New hostels, Learners Arena pool/squash)
- **KEEP:** `src/interiors/Shade.tsx` (generic interior shader helper).
- **ADD `src/interiors/ssn/` (~7–9 compact, parameterized modules, all strictly derived from `inner(b)` + `b.core`):**
  1. `helpers.ts` — shared floor/ceiling/partition/door/lift (`useLift`)/lighting/sign builders parameterized by `Building`.
  2. `AcademicBlock.tsx` — reused for all 4 academic blocks (`cse-it-block`, `ece-eee-block`, `mech-civil-block`, `chem-bio-sci-block`), showing department reception, corridor, lecture hall, and dept lab benches (custom signage per dept pair!).
  3. `Library.tsx` — Central Library (double-height reading atrium, bookshelves, study booths, alumni book corner, upper balcony via lift/stair).
  4. `Auditorium.tsx` — reused for `main-auditorium` & `mini-auditorium` (raked seating rows, stage, curtains, podium, acoustic walls).
  5. `IFound.tsx` — SSN Incubation Foundation (startup pods, glass meeting room, demo-day pitch stage, alumni mentor wall).
  6. `Canteen.tsx` — Main Canteen (dosa/idli/puff/filter-coffee serving counter, long dining tables, warm overhead lighting).
  7. `Hostel.tsx` — reused for `boys-hostel` & `girls-hostel` (ground lobby, laundry counter for Reetha quest, lift to level 2 twin rooms + common room).
  8. `IndoorStadium.tsx` — Indoor Stadium (wooden badminton/basketball courts, spectator strip, gym bay upstairs).
- **Cross-team fix required:** Move `FAILURES` out of `src/interiors/blockA/failures.ts` into `src/game/data/quiz.ts` (SSN/engineering trivia!) before deleting `blockA/`, so `src/game/mini/quiz.ts` has zero imports from `src/interiors/`.

---

### C. Spawn Point & Collision Bounds

| Constant / Mechanism | Current Rishihood Value | New SSN Value | File(s) |
|---|---|---|---|
| `START` export | `PLACES.find(id === 'main-gate')` → `[46.5, 0.15, 174]`, `heading: 0` | **`[0, 0, 162]`, `heading: 0`** (or `[0, BASE, 162]` if matching `world.contract.test.ts`; looking straight north `-z` at Fountain → Alumni Avenue → Clock Tower) | `src/world/index.tsx`, `src/world/rooms.ts`, `src/world/ssnLandmarks.ts` |
| `BOUNDARY` | `[-107.5..119, -173..253]` | **`[-160..160, -192..172]`** (320 × 364 m walled campus) | `src/world/ssnLandmarks.ts`, `src/world/site/data.ts`, `src/world/site/walls.ts` |
| Ground colliders | `W=-150, E=150, N=-210, S=290` (40 m tiles + `POOL_PIT` cut-out) | **`W=-210, E=210, N=-240, S=230`** (40 m non-overlapping tiles, flat `y = 0` + Clock Tower Park `COURT_Y = 0.14`) | `src/world/site/surface.ts` |
| Perimeter walls | `SOLID_HEIGHT = 12`, openings at Gate 2 & shut gates | Same `SOLID_HEIGHT = 12` around `[-160..160, -192..172]`; Main OMR Gate opening `x ∈ [-12, 12], z = 170` | `src/world/site/walls.ts` |
| `DRIVE_STRIP` | `x0: 43, x1: 50, z0: 95, z1: 168` | Replaced by **Ring Road** 8 m loop (`x = ±96`, `z = 122`, `z = -64`) + Entrance Plaza `x ∈ [-14, 14], z ∈ [126, 170]` | `src/world/buildings.ts`, `src/world/site/data.ts` |
| Floor check / interior guard | `setFloorCheck((x, y, z) => isBuilt() && floorReady(x, y, z))` | **KEEP intact** (`nearInteriors.ts` reads `INTERIORS` from SSN building list) | `src/world/index.tsx`, `src/world/nearInteriors.ts` |
| Vehicle drive check | `setDriveCheck((x, y, z) => buildingAt(x, y, z) === null)` | **KEEP intact** (blocks scooters from entering buildings; automatically follows SSN `BUILDINGS`) | `src/game/scene/Gigs.tsx` |
| Map `VIEW` bounds | `{ x0: -84, x1: 120, z0: -176, z1: 196 }` (`204 × 372`) | **`{ x0: -164, x1: 164, z0: -196, z1: 188 }`** (`328 × 384`, aspect `0.854`) | `src/game/ui/mapArt.ts`, `tests/game.map.test.ts` |

---

### D. Game Systems — Activities, Tour, Story, Quests, NPCs, Badges, Collectibles, Rides, Minis (`src/game/**`)

| File(s) | Current Rishihood Content | SSN Migration Action |
|---|---|---|
| `src/game/data/places.ts` | `HOSTELS` (`r1/new/old`), `CUSTOM` (`fountain`, `canopy`, `neem`, `clans`, `forest`, `bed`, `tap`, `sutras`, `stairTop`), `LIFTS`, `ARRIVE` | Refactor to `HOSTELS` (`boys`, `girls`), `CUSTOM` (`fountain`, `clock-tower`, `alumni-plaque`, `oat`, `invente`, `ifound-pitch`, `ashwins`, `cricket-pitch`, `basketball`), `LIFTS` derived from SSN `BUILDINGS.core`, `ARRIVE` inside SSN rooms |
| `src/game/explore.ts` | **13 Explore activities:** `lap` (Samosa Lap), `fest` (Damru Fest), `ride`, `mess`, `hoops`, `library`, `toss` (ring toss), `room` (R1), `pool`, `monsoon`, `stage` (auditorium), `fog` (winter fog), `hunt` (kulhads) | **13 SSN Explore activities:** `lap` (**Campus Dash**), `fest` (**Instincts & Invente**), `ride` (**OMR Gate to Hostels Ride**), `canteen` (**Main Canteen & Ashwin's**), `hoops` (**Basketball Courts**), `library` (**Central Library**), `clocktower` (**Clock Tower Evening Hangout / Ring Toss**), `hostel` (**Hostel Life**), `cricket` (**Cricket Ground & Ramps**), `monsoon` (**Chennai Rain at Clock Tower Park**), `stage` (**Main Auditorium Stage**), `alumni` (**Alumni Avenue Walk**), `hunt` (**Puff & Chai Hunt**) |
| `src/game/data/tour.ts` | 13 Rishihood stops + `START_VIEW` / `START_TALL` | 13 SSN stops (`OMR Gate`, `Entry Fountain`, `Alumni Avenue`, `CSE/IT & ECE/EEE`, `Mech/Civil & Chem/Bio/Sci`, `Clock Tower Park`, `Central Library`, `Main Auditorium`, `iFound & Invente`, `OAT / Instincts Stage`, `Main Canteen & Ashwin's`, `Hostels`, `Cricket Ground & Indoor Stadium`) + `START_VIEW` looking north down Alumni Avenue to the Clock Tower (`from: [0, 8, 166], to: [0, 8, 24]`) |
| `src/game/data/quests.ts` | `story` ("First day at Rishihood", 9 steps) + 13 side quests (`clan`, `walk`, `breakfast`, `laundry`, `sapling`, `tokens`, `failures`, `chai`, `damru`, `jali`, `hoops`, `rally`, `sutras`) | Rename `story` → **"Alumni Homecoming" / "Back at SSN"** (Gate → Fountain → Alumni Avenue plaque → Clock Tower Park → Check in at CSE/IT or Hostel → Main Canteen lunch → Central Library → iFound demo pitch → Instincts Stage evening reunion!). Re-theme side quests (`clans`, `walk`, `canteen`, `laundry`, `plaque-tour`, `tokens` [Merit/Innovation/Fellowship], `quiz` [SSN trivia], `ashwins` [Ashwin's/Tea kiosk order run], `instincts` [night ring toss under Clock Tower Park], `pattern` [campus crest/tile puzzle], `hoops`, `rally` [table tennis at Indoor Stadium], `ifound` [pitch challenge]). |
| `src/game/data/npcs.ts` | 22 invented food-named NPCs (`Mishti`, `Kesar`, `Dhaniya`, `Haldi`, `Idli`, `Adrak`, etc.) + `CROWD_NAMES` + `CHATTER` | Reposition all NPCs to SSN landmarks (Clock Tower Park, Alumni Avenue, CSE/IT lobby, Library, iFound, Main Canteen, Ashwin's/Tea Kiosk, Boys'/Girls' Hostel laundry, Basketball Court, Cricket Pavilion, Indoor Stadium). Give authentic South-Indian/Chennai alumni/student-friendly invented names & Chennai campus chatter (filter coffee, egg puffs, OMR bus, Instincts, Invente, Clock Tower!). |
| `src/game/data/badges.ts` | 22 badges (`first-day`, `damru`, `kulhad collector`, etc.) | Re-theme labels/descriptions (`SSN Homecoming`, `Instincts Night`, `Puff & Chai Collector`, `Alumni Avenue Walker`, `Campus Dash Gold`, etc.). |
| `src/game/data/collectibles.ts` | 40 items: 24 outdoor `kulhad` + 16 indoor `tile` | **40 SSN items:** 24 outdoor **Puff / Filter-Coffee (`puff` / `chai`)** + 16 indoor **SSN Crest / Tile (`tile`)** placed strictly at verified SSN coordinates (see Section 3). |
| `src/game/data/tokens.ts` | `Jigyasa`, `Chikeersha`, `Ananda` | 3 SSN pillars (e.g., **Knowledge** in Central Library, **Innovation** in iFound, **Fellowship** at Clock Tower Park). |
| `src/game/data/clans.ts` | `Chola`, `Maratha`, `Vijaya`, `Rajputana` | Update to 4 Tamil/SSN alumni houses (e.g., **Pallava, Chola, Pandya, Chera** — or **Kaveri, Vaigai, Palar, Tamirabarani**) with SSN-harmonized palette. Update validator list in `src/game/rules.ts` (`FITS.clan` & `FITS.hostel`). |
| `src/game/data/menu.ts` | North-Indian veg mess menu + Chai Adda (`cutting`, `momos`, `paratha`, `samosa`, `maska`) | **Chennai / SSN Canteen & Ashwin's menu:** Idli-Sambar, Masala Dosa, Pongal, Sambar/Curd Rice, Veg Biryani, Filter Coffee, Egg/Veg Puff, Samosa, Rose Milk, Lemon Juice! |
| `src/game/data/rides.ts` | 4 scooter stands, 3 ramps, `Samosa Lap` (510 m, 12 gates, 15 samosas, `[45, 55, 75] s`) | 5 scooter stands, **4 ramps** (`cricket-w`, `cricket-e`, `dash-w`, `dash-e`), **`Campus Dash`** (756 m wide 8 m loop, 16 gates, 18 puffs, `[50, 65, 90] s`). |
| `src/game/data/crowd.ts` | `ROUTES`, `POSTS`, `FEST_POSTS`, `MESS_SEATS`, `DINING_SEATS`, `LIBRARY_SEATS`, `CLASS_SEATS` | Rebuild all `ROUTES` along Alumni Avenue, Clock Tower Park, Ring Road, Hostel walkways, and Canteen/Sports paths; rebuild seat arrays to match `src/interiors/ssn/` chair exports! |
| `src/game/mini/quiz.ts` | Imports `FAILURES` from `../../interiors/blockA/failures` | **Decouple:** Move trivia bank to `src/game/data/quiz.ts` (10 SSN/OMR/engineering trivia Qs) and update `quiz.ts`. |
| `src/game/mini/jali.ts`, `rally.ts` | Generic puzzle/rally logic | **KEEP** (re-label UI strings from "Mend the jali" → "SSN Crest Tile Puzzle" / "Pattern Puzzle" if desired). |
| `src/game/dialogue.ts` | Rishihood dialogue (Block A/B/C, R1, Ashok Goel, Pushpa Devi, Miyawaki, Panini, Hinglish) | Rewrite for **SSN Alumni Edition** (warm Chennai/alumni voice — Clock Tower memories, Alumni Avenue, OMR buses, filter coffee at Main Canteen, puffs at Ashwin's, Instincts & Invente). |
| `src/game/director.ts`, `rules.ts`, `save.ts`, `session.ts`, `money.ts`, `WithOverlay.tsx`, `Game.tsx`, `Overlay.tsx` | Persist key `ru-campus-game` (`save.ts`), `FITS.clan`/`FITS.hostel` (`rules.ts`), `Damru Fest` toast (`Fest.tsx`), `ru-campus-save` tab sync (`Runtime.tsx`), `room` mapping (`director.ts`), `BALLISTICS` hoop anchor (`ballistics.ts`) | Update persist key → `'ssn-campus-game'`, `FITS.clan`/`FITS.hostel`, NPC rooms & `front` offsets, `SAPLING_SPOTS` → alumni plaque/tree spots, `ballistics.ts` `HOOP` → SSN Basketball Court #1 `(128, 3.05, 37 - 12.425)` (rotated E-W? Check court heading!), `TABLE` (ring toss) → Clock Tower Park `(12, 24)` or `(0, 10)` clear lawn spot! |
| `src/game/crowd/*` (6 files) | `actors.ts`, `clips.ts`, `Crowd.tsx`, `dodge.ts`, `figure.ts`, `route.ts` | **KEEP** (minor: `figure.ts` `customProgramCacheKey` `'ru-crowd'` → `'ssn-crowd'`; `actors.ts` reads `ROUTES`/`POSTS`/`FEST_POSTS`). |
| `src/game/gigs/*` (3 files) | `live.ts`, `rules.ts`, `run.ts` | **KEEP** (minor: `run.ts` replaces `samosas` variable names if desired, otherwise reads `LAP` automatically). |
| `src/game/scene/*` (9 files) | `Cameras.tsx`, `Fest.tsx`, `FestGround.tsx`, `Finds.tsx`, `Gigs.tsx`, `Runtime.tsx`, `SetPieces.tsx`, `Throws.tsx`, `ballistics.ts` | Update `Fest.tsx` (`Instincts Fest`), `FestGround.tsx` (import `STAGE` from Instincts fest), `Gigs.tsx` (puff mesh tint/geometry instead of samosa), `Runtime.tsx` (`ssn-campus-save` / `ssn-campus-game`), `SetPieces.tsx` (Alumni Avenue plaques, ring toss stall near Clock Tower Park, club/house flags, lantern light position at Clock Tower Park / OAT stage), `ballistics.ts` (`TABLE`, `HOOP`, `BOARD_Z`, `SPOTS` synced to SSN coordinates!). |

---

### E. UI Overlays, Title Screen, Mini-Map, HUD, Options, Journal, CSS (`src/ui/**`, `src/game/ui/**`, `index.html`)

- **`index.html`**: Replace title `"Rishihood Campus World (unofficial)"`, description, `<meta name="theme-color" content="#0b3d91">`, `#boot` heading `"Welcome back to SSN"` / `"Opening the OMR gates…"`, remove `<link rel="preload" href="/src/ui/gate.webp">` and replace `#boot` background image with a crisp SSN Blue + Sandstone CSS geometric Clock Tower gradient/SVG!
- **`public/favicon.svg`**: Replace terracotta jali square with **SSN Blue `#0b3d91` + white Clock Tower silhouette / crest**.
- **`src/ui/base.css`**: Switch CSS vars from `--brick: #a5523f; --red: #c3202f; --cream: #f5f0e8;` to **SSN Blue & Sandstone/Gold**: `--cream: #f4f1ea; --ink: #141b26; --brick: #0b3d91; --red: #d99b26;` (or primary accent `#0b3d91`, alert/sign highlight `#1a5cc8` + warm gold `#d99b26`). Remove `url('./gate.webp')` on `.stage` and use SSN blue/sandstone gradient fallback until Canvas mounts.
- **`src/ui/game.css`** (590 lines): Re-theme `--stone`, `--teal`, `--brick-dark`, `--jali` SVG pattern (replace terracotta jali with subtle SSN blue/gold architectural lattice). Optionally keep `.ru-*` class prefix (or batch rename to `.ssn-*` cleanly — keeping or renaming must stay 100% consistent with `src/game/ui/*.tsx`!). Keeping `.ru-*` OR renaming both inside Agent 4's ownership is safe; renaming to `.ssn-*` gives zero leftover `ru-` hits!
- **`src/game/ui/Start.tsx`**: Retitle to **"SSN Campus World"** / *"Alumni Edition — Kalavakkam, OMR"*, re-label `Ride` → `Campus Dash`, `Story` → `Alumni Walk`, **keep** `Made by sshivanshg on GitHub` attribution footer + unofficial disclaimer naming SSN College of Engineering.
- **`src/game/ui/Explore.tsx`**: Replace `import.meta.glob('./explore/*.jpg')` (Rishihood screenshots!) with SSN-themed procedural SVG/Canvas poster cards (or freshly captured SSN WebGL screenshots once built).
- **`src/game/ui/MapPanel.tsx`**, **`mapArt.ts`**, **`mapPins.ts`**, **`MiniMap.tsx`**:
  - Update `VIEW` to `{ x0: -164, x1: 164, z0: -196, z1: 188 }`.
  - Redraw `drawCampus()` for SSN colors (SSN blue roofs/accents, lush green lawns, Clock Tower circle, Alumni Avenue, Cricket Oval, 2 Basketball Courts, Tennis/Volleyball pad, OMR highway at south).
  - Update `PIN` offsets in `mapPins.ts` for any neighboring SSN pins (e.g., `ashwins`, `mini-auditorium`, `clock-tower`, `fountain`, `main-gate`).
  - Update `aria-label` in `MapPanel.tsx` (OMR Gate at bottom, Cricket Ground & Hostels at top, Clock Tower at center).
- **`src/game/ui/Hud.tsx`**, **`Journal.tsx`**, **`Options.tsx`**, **`Ride.tsx`**, **`Minis.tsx`**, **`Small.tsx`**, **`Talk.tsx`**, **`Tour.tsx`**, **`parts.tsx`**:
  - Scrub all Rishihood strings (`Damru Fest` → `Instincts Fest`, `Samosa Lap` → `Campus Dash`, `samosas` → `puffs`, `Kulhads` → `Puffs & Chai`, `Chai Adda` → `Ashwin's & Tea Kiosk`, `Ashok Goel` → `Central Library`, `Barfi` → SSN NPC name, etc.).
  - Update `Options.tsx` credits (remove Esri/Rishihood outline claim; state synthesized SSN Campus World layout + MIT license + keep `licences.txt`).

---

### F. Data, Scripts, Config, Public & Tests

- **`package.json`**: Change `"name": "ru-3d"` → `"name": "ssn-campus-world"` (do not touch dependencies or scripts).
- **`scripts/outlines.mjs`**: Update `title`, `attribution`, `imagery` fields to SSN Campus World (keep generating `public/campus-outlines.json` cleanly before `vite build`).
- **`docs/research/campus.geo.json`**: Update `origin: { lat: 12.8403, lon: 80.1542 }`, `boundary`, `gates`, `buildings`, `roads`, `areas`, `trees` to match `src/world/ssnLandmarks.ts` (so `scripts/outlines.mjs` outputs valid SSN outlines!).
- **`docs/research/map.md`**, **`docs/OPEN-QUESTIONS.md`**, **`docs/ENGINE.md`**, **`docs/KIT.md`**, **`README.md`**, **`CONTRIBUTING.md`**, **`.github/*`**: Update `README.md` (remove Rishihood screenshot & `ru-campus-walk` links, document SSN Campus World), update `.github/ISSUE_TEMPLATE` & `pull_request_template.md` references.
- **`public/campus-outlines.json`**: Regenerated automatically by `npm run outlines` / `npm run build`.
- **`tests/` (30 files)**:
  - **Keep untouched (engine tests):** `kit.test.ts`, `player-avatar.test.ts`, `player-input.test.ts`, `player-logic.test.ts`, `player-motor.test.ts`, `stage.room.test.ts`, `stage.zones.test.ts`, `env.driver.test.ts`, `env.room.test.ts`, `env.schedule.test.ts`.
  - **Update for SSN:**
    - `env.sun.test.ts` — change describe title to Chennai/Kalavakkam; update sunrise/sunset times for `12.84° N, 80.15° E` (~05:42 / 18:38 Jun, ~06:26 / 17:46 Dec); **crucial fix:** in summer at `12.84° N` (< `23.44°`), noon sun azimuth is **`0°` (due north)**, not `180°` (due south)! Winter noon stays due south (`z > 0.7`, altitude `~54°`, `cos(54°) ≈ 0.59` — check `out.z > 0.5`, NOT `> 0.7`!).
    - `store.test.ts` & `device.test.ts` — update storage keys `'ru-campus-save'` → `'ssn-campus-save'` and `'ru-campus-game'` → `'ssn-campus-game'`.
    - `world.contract.test.ts` — update assertions for the 12 SSN `BUILDINGS` (no `NEW_TOWER`, no `PUSHPA_DEVI`, no `SUNK`), verify footprints don't overlap, doors face open space, cores fit stairs, outdoor spawns at `groundY`.
    - `academic.test.ts`, `blockA.test.ts`, `blockA.upper.test.ts`, `blockBC.test.ts`, `living.test.ts`, `residential.test.ts` — replace with concise SSN shell & interior contract tests (`tests/ssn.world.test.ts`, `tests/ssn.interiors.test.ts`) verifying all 12 buildings' shells, rooms, cores, doors, stairs, and zero Rishihood strings!
    - `site.corrections.test.ts`, `site.ground.test.ts`, `site.walk.test.ts`, `helpers/siteGrid.ts` — update for SSN `BOUNDARY`, `ROADS`, `CLOCK_TOWER`, `CRICKET_OVAL`, `BASKETBALL_COURTS`, walkability grids.
    - `interiors.test.ts` — update imports/building IDs to SSN `INTERIORS`.
    - `game.explore.test.ts` — update for Instincts Fest stage check, 13 SSN outings, new SVG/data-URI or captured SSN artwork check (instead of Rishihood `explore/*.jpg`).
    - `game.map.test.ts` — update `height = (width * 384) / 328` ratio, SSN pin IDs, `whereAt()` assertions.
    - `game.ride.test.ts` — update for Campus Dash 756 m loop, 4 ramps, medal times.
    - `game.rules.test.ts` — update clans, hostels, quiz bank (`src/game/data/quiz.ts`), quest IDs, dishes.
    - `game.world.test.ts` — verify all SSN NPCs, crowd routes, fest posts, 40 collectibles, 3 tokens, quest spots, lifts, and `TRAVEL` stops sit on free floor with zero collider hits!

---

## 3. Proposed Single-Source-of-Truth: `src/world/ssnLandmarks.ts`

All coordinates in metres (`x` east, `z` south, `y` up). Verified mathematically via Node script: **0 pairwise overlaps, 0 road collisions, 0 blocked doors, 0 ramp collisions, 0 collectible collisions.**

### Campus Envelope & Spawn
```ts
export const SSN_GEO = { lat: 12.8403, lon: 80.1542, name: 'SSN College of Engineering, Kalavakkam, OMR, Chennai' } as const
export const BOUNDARY: Box2 = { x0: -160, x1: 160, z0: -192, z1: 172 } // 320 x 364 m
export const SOUTH_WALL_Z = 172
export const OMR_ROAD_Z = 198 // Outer highway running E-W south of campus (z ∈ [184, 212])
export const MAIN_GATE = { x0: -12, x1: 12, z: 170, arch: { x0: -13.5, x1: 13.5, z0: 166.5, z1: 170.5 }, height: 11 } as const
export const SPAWN = { position: [0, 0, 162] as P3, heading: 0 } as const // Looking north (-z) toward Fountain -> Alumni Avenue -> Clock Tower
```

### Central Spine & Signature Outdoor Landmarks
| # | Landmark | Footprint (`Box2`) | Size (m) | Height / Notes |
|---|---|---|---|---|
| 1a | **Main OMR Entrance Gate** | `x0: -13.5, x1: 13.5, z0: 166.5, z1: 170.5` | 27 × 4 | 11 m arch; side cabins `[-18..-13.5]×[165..169.5]` and `[13.5..18]×[165..169.5]` (h = 3.8 m) |
| 1b | **Entry Fountain & Roundabout** | `x0: -7.5, x1: 7.5, z0: 134.5, z1: 149.5` | 15 × 15 | Center `(0, 142)`, r = 7.5 m basin, h = 2.8 m jets; 12.5 m north of spawn, 8.5 m south of ring road |
| 2a | **Clock Tower** | `x0: -4.5, x1: 4.5, z0: 19.5, z1: 28.5` | 9 × 9 | Center `(0, 24)`, **26 m tall** white/SSN-blue shaft, 4 glowing clock faces at `y = 19.5 m`, domed spire |
| 2b | **Clock Tower Park** | `x0: -24, x1: 24, z0: 0, z1: 48` | 48 × 48 | Raised plaza `y = 0.14`, octagonal lawn, 8 hangout benches, lamps, trees |
| 3 | **Alumni Avenue** | `x0: -10, x1: 10, z0: 48, z1: 118` | 20 × 70 | Tree-lined grand promenade; 6 interactive batch plaques at `[±6.2, 104]`, `[±6.2, 83]`, `[±6.2, 62]` |
| 14a | **OAT / Instincts Main Stage** | `x0: -9, x1: 9, z0: -54, z1: -46` | 18 × 8 | Faces south `+z` onto fest lawn `[-24..24]×[-46..-10]`; low permanent stage, truss/screens on `fest === true` |
| 14b | **Invente Tech Booths** | `x = ±20`, `z = -36, -28, -20` | 6 booths | 3 east + 3 west facing the central lawn (2.8 × 2.6 m each; clear of roads & buildings) |

### 12 Enterable Buildings (Contract for `src/world/buildings.ts`)
| # | Building ID & Name | Footprint (`Box2`) | Size (m) | Floors × Storey = H | Core (`Box2`) | Door(s) `[x, y, z]` & `side` | Clear Facing |
|---|---|---|---|---|---|---|---|
| 4a | `cse-it-block` — **CSE & IT Block** | `x0:-84, x1:-34, z0:76, z1:108` | 50 × 32 | `4 × 3.9 = 15.9` | `[-83.7,-75, 88,96]` | `[-34, BASE, 92]` (`e`), `[-59, BASE, 76]` (`n`) | Alumni Ave / plaza |
| 4b | `ece-eee-block` — **ECE & EEE Block** | `x0:-84, x1:-34, z0:32, z1:64` | 50 × 32 | `4 × 3.9 = 15.9` | `[-83.7,-75, 44,52]` | `[-34, BASE, 48]` (`e`), `[-59, BASE, 64]` (`s`) | Clock Tower Park |
| 4c | `mech-civil-block` — **Mechanical & Civil Block** | `x0:34, x1:84, z0:76, z1:108` | 50 × 32 | `4 × 3.9 = 15.9` | `[75,83.7, 88,96]` | `[34, BASE, 92]` (`w`), `[59, BASE, 76]` (`n`) | Alumni Ave / plaza |
| 4d | `chem-bio-sci-block` — **Chem, Biomed & Sciences** | `x0:34, x1:84, z0:32, z1:64` | 50 × 32 | `4 × 3.9 = 15.9` | `[75,83.7, 44,52]` | `[34, BASE, 48]` (`w`), `[59, BASE, 64]` (`s`) | Clock Tower Park |
| 5 | `central-library` — **Central Library** | `x0:-80, x1:-34, z0:-14, z1:18` | 46 × 32 | `3 × 4.5 = 14.5` | `[-79.7,-71, -2,6]` | `[-34, BASE, 2]` (`e`), `[-57, BASE, 18]` (`s`) | Clock Tower Park |
| 6 | `main-auditorium` — **Main Auditorium** | `x0:34, x1:82, z0:-14, z1:18` | 48 × 32 | `2 × 5.5 = 13.5` | `[73,81.7, -13.7,-5]` | `[34, BASE, 2]` (`w`), `[58, BASE, 18]` (`s`) | Clock Tower Park |
| 7 | `mini-auditorium` — **Mini Auditorium** | `x0:34, x1:60, z0:-54, z1:-28` | 26 × 26 | `2 × 4.5 = 9.8` | `[51,59.7, -53.7,-45]` | `[34, BASE, -41]` (`w`) | Invente / OAT Lawn |
| 8 | `ifound` — **iFound Incubation** | `x0:-80, x1:-36, z0:-54, z1:-28` | 44 × 26 | `2 × 4.2 = 9.2` | `[-79.7,-71, -45,-37]` | `[-36, BASE, -41]` (`e`) | Invente / OAT Lawn |
| 9a | `main-canteen` — **Main Canteen** | `x0:-20, x1:20, z0:-106, z1:-76` | 40 × 30 | `1 × 6.0 = 7.5` | none (`[-20,-20,-76,-76]`) | `[0, BASE, -76]` (`s`), `[0, BASE, -106]` (`n`) | North Ring / Cricket |
| 10a | `boys-hostel` — **Boys' Hostel** | `x0:-106, x1:-70, z0:-162, z1:-98` | 36 × 64 | `5 × 3.3 = 17.5` | `[-105.7,-97.5, -134,-125]` | `[-70, BASE, -130]` (`e`) | Cricket West Lawn |
| 10b | `girls-hostel` — **Girls' Hostel** | `x0:70, x1:106, z0:-162, z1:-98` | 36 × 64 | `5 × 3.3 = 17.5` | `[97.5,105.7, -134,-125]` | `[70, BASE, -130]` (`w`) | Cricket East Lawn |
| 13 | `indoor-stadium` — **Indoor Stadium** | `x0:108, x1:148, z0:-48, z1:8` | 40 × 56 | `2 × 5.0 = 13.0` | `[139,147.7, -24,-16]` | `[108, BASE, -20]` (`w`) | East Ring Road |

*All 9 departments covered:* **CSE, IT, ECE, EEE, Mechanical, Chemical, Biomedical, Civil, Sciences.**  
*Every core exceeds `world.contract.test.ts` minimum stair dimensions (`run + 1.2 m × 2.52 m`).*  
*Every building open floor list:* academic blocks & library & ifound & stadium `[0, 1]`, hostels `[0, 2]`, auditoria & canteen `[0]`.

### Side Food Stalls, Sports & Parking
| # | Area | Footprint (`Box2`) | Size (m) | Details |
|---|---|---|---|---|
| 9b | **Ashwin's Kiosk** | `x0: 66, x1: 80, z0: -52, z1: -44` | 14 × 8 | South-west open serving counter + canopy & tables (6 m clear east of Mini Auditorium) |
| 9c | **Tea & Juice Kiosk** | `x0: 66, x1: 80, z0: -38, z1: -30` | 14 × 8 | Filter coffee, rose milk, snacks (6 m south of Ashwin's) |
| 11 | **Cricket Ground** | `x0: -50, x1: 50, z0: -178, z1: -116` | 100 × 62 | Center `(0, -147)`, oval outfield, `20 m` pitch, stumps, floodlights, 20 m clear to hostels, 10 m to Canteen |
| 12 | **Basketball Courts (×2)** | `x0: 108, x1: 148, z0: 22, z1: 78` | 40 × 56 | Two E-W `28 × 15 m` courts centered at `(128, 37)` & `(128, 63)` + spectator bleachers & floodlights |
| — | **Tennis & Volleyball Pad** | `x0: -148, x1: -108, z0: -48, z1: 48` | 40 × 96 | West-side outdoor courts buffering the academic ring |
| — | **Bus Bay & Car Park** | `x0: -148, x1: -108, z0: 64, z1: 114` | 40 × 50 | South-west parking lot outside ring road |

### Campus Dash Ring Road Loop (8 m wide, 100% obstacle-free!)
- **South Straight:** `z = 122` (`z ∈ [118, 126]`), `x ∈ [-96, 96]` (10 m clear of academic blocks, 8.5 m clear of Fountain)
- **East Straight:** `x = 96` (`x ∈ [92, 100]`), `z ∈ [-64, 122]` (8 m clear of inner blocks & Indoor Stadium/Basketball)
- **North Straight:** `z = -64` (`z ∈ [-68, -60]`), `x ∈ [-96, 96]` (6 m clear of iFound/Mini Aud, 8 m clear of Main Canteen)
- **West Straight:** `x = -96` (`x ∈ [-100, -92]`), `z ∈ [-64, 122]` (8 m clear of inner blocks & Tennis/Parking)
- **Total Loop Length:** **`756 m`** (est. `47 s` @ 16 m/s, `54 s` @ 14 m/s, `63 s` @ 12 m/s → Gold `50 s`, Silver `65 s`, Bronze `90 s`!).
- **Recommended direction:** Counterclockwise starting `(0, 122)` heading East (`heading = -Math.PI / 2`) → North → West → South → back to `(0, 122)`.

### Scooter Ramps (4 total — clear of buildings & trees)
| ID | Center `[x, y, z]` | `heading` (ride direction) | Size (`w × len × h`) | Notes |
|---|---|---|---|---|
| `cricket-w` | `[-55.8, 0, -148]` | `0` (north) | `3.6 × 4.0 × 0.95` | 4 m west of Cricket Oval, 12.4 m east of Boys' Hostel |
| `cricket-e` | `[55.8, 0, -148]` | `0` (north) | `3.6 × 4.0 × 0.95` | 4 m east of Cricket Oval, 12.4 m west of Girls' Hostel |
| `dash-w` | `[-96, 0, 30]` | `Math.PI` (south) | `3.6 × 4.0 × 0.95` | On West Ring Road (2.2 m bypass each side) |
| `dash-e` | `[96, 0, 40]` | `0` (north) | `3.6 × 4.0 × 0.95` | On East Ring Road (2.2 m bypass each side) |

### 24 Outdoor Puff / Chai Collectibles (All Verified Clear!)
`[0, 155]` (gate), `[11, 142]` (fountain-e), `[-11, 142]` (fountain-w), `[0, 106]` (alumni-s), `[0, 68]` (alumni-n), `[0, 36]` (clock-s), `[0, 12]` (clock-n), `[14, 24]` (clock-e), `[-14, 24]` (clock-w), `[-28, 92]` (cse-walk), `[-28, 48]` (ece-walk), `[-28, 2]` (lib-plaza), `[28, 92]` (mech-walk), `[28, 48]` (chem-walk), `[28, 2]` (aud-plaza), `[0, -32]` (oat-center), `[-29, -41]` (ifound-entry), `[29, -41]` (mini-entry), `[63, -48]` (ashwins), `[63, -34]` (tea-kiosk), `[14, -71]` (canteen-lawn), `[0, -147]` (cricket-pitch), `[128, 50]` (bball-mid), `[103, -20]` (stadium-front).  
*(Plus 16 indoor SSN Crest Tiles placed at each enterable room's verified `spawn` offset — 40 collectibles total!)*

### Verified Clearances Summary
- Inner blocks → Ring Road inner edge: `8 m` (E/W), `6 m` (N), `10 m` (S)
- Ring Road outer edge → Outer facilities: `8 m` (Stadium, Basketball, Tennis/Volley, Main Canteen), `8.5 m` (Fountain)
- Academic block N–S gaps: `12 m` (between South & Mid academic), `14 m` (Mid ↔ Library/Main Aud, Library/Main Aud ↔ iFound/Mini Aud)
- Main Canteen north door → Cricket Oval: `10 m` | Cricket Oval → Hostels: `20 m` each side
- Mini Auditorium → Ashwin's / Tea Kiosk: `6 m` | Spawn `[0, 162]` → Fountain: `12.5 m`, South wall: `10 m`
- Clock Tower → Clock Tower Park edges: `19.5 m` on all 4 sides

---

## 4. Parallel Refactor Strategy & Disjoint File Ownership

All three implementation agents can run **simultaneously with ZERO file collisions** once the contract exports in `src/world/ssnLandmarks.ts`, `src/world/buildings.ts`, and `src/world/rooms.ts` are agreed above!

### Agent 2 — 3D World, Environment, Interiors & Geo Data
**Owns (exclusive write access):**
- `src/world/**` (create `src/world/ssnLandmarks.ts`; refactor `buildings.ts`, `rooms.ts`, `nearInteriors.ts`, `index.tsx`, `Academic.tsx`, `Residential.tsx`, `Site.tsx`, `src/world/site/*`, `src/world/academic/*`, `src/world/residential/*`)
- `src/interiors/**` (keep `Shade.tsx`; delete `blockA/`, `blockBC/`, `living/`; build parameterized `src/interiors/ssn/*`)
- `src/env/sun.ts`, `src/env/audio.ts`, `src/env/schedule.ts` (SSN coordinates `12.8403° N, 80.1542° E`, OMR south audio, coastal birds)
- `src/kit/props.ts` (comment tweak only at L657)
- `docs/research/campus.geo.json`, `scripts/outlines.mjs` (so `npm run build` outputs valid SSN `public/campus-outlines.json`)
- **World/Env Tests:** `tests/env.sun.test.ts`, `tests/world.contract.test.ts`, `tests/interiors.test.ts`, `tests/site.corrections.test.ts`, `tests/site.ground.test.ts`, `tests/site.walk.test.ts`, `tests/helpers/siteGrid.ts`, replace/update `tests/academic.test.ts`, `tests/blockA.test.ts`, `tests/blockA.upper.test.ts`, `tests/blockBC.test.ts`, `tests/living.test.ts`, `tests/residential.test.ts`.

**Contract exported by Agent 2 (never rename without notifying `@all`):**
- `src/world/ssnLandmarks.ts` exports Section 3 constants.
- `src/world/buildings.ts` exports `BUILDINGS`, `CSE_IT_BLOCK`, `ECE_EEE_BLOCK`, `MECH_CIVIL_BLOCK`, `CHEM_BIO_SCI_BLOCK`, `CENTRAL_LIBRARY`, `MAIN_AUDITORIUM`, `MINI_AUDITORIUM`, `IFOUND`, `MAIN_CANTEEN`, `BOYS_HOSTEL`, `GIRLS_HOSTEL`, `INDOOR_STADIUM`, `BASE`, `WALL`, `floorY`, `inner`.
- `src/world/rooms.ts` exports `ROOMS`, `PASSAGES`, `INNER_DOORS`, `FLIGHTS`, `PLACES`, `roomById`.
- `src/world/site/InstinctsFest.tsx` (or `DamruFest.tsx` kept as filename with Instincts content to minimize import churn — **prefer keeping filename `DamruFest.tsx` exporting `STAGE` & default component, OR updating both `FestGround.tsx` and `DamruFest.tsx` together via board note!** Recommendation: rename cleanly to `src/world/site/InstinctsFest.tsx` and coordinate the 1-line import in `src/game/scene/FestGround.tsx`).
- `src/world/site/data.ts` keeps exporting `BOUNDARY`, `COURT_RECTS`, `COURT_TREADS`, `COURT_Y`, `BASKETBALL`, `CRICKET_OVAL`, `ROADS`, `SHELLS`, `TREES`. (Agent 2 must notify `@all` if any exported name in `site/data.ts` changes!)
- `src/world/site/ramps.ts` imports `RAMPS` from `../../game/data/rides` (unchanged interface).

### Agent 3 — Game Data, Story, Quests, Dialogue, NPCs, Rides, Crowd & Scene Logic
**Owns (exclusive write access):**
- `src/state/store.ts` (`'ssn-campus-save'`)
- `src/game/data/**` (all 11 files + new `src/game/data/quiz.ts` decoupling `src/interiors/blockA/failures.ts`!)
- `src/game/dialogue.ts`, `src/game/director.ts`, `src/game/explore.ts`, `src/game/rules.ts`, `src/game/save.ts`, `src/game/mini/quiz.ts`, `src/game/mini/jali.ts` (text only if needed)
- `src/game/scene/**` (`Cameras.tsx`, `Fest.tsx`, `FestGround.tsx`, `Finds.tsx`, `Gigs.tsx`, `Runtime.tsx`, `SetPieces.tsx`, `Throws.tsx`, `ballistics.ts`)
- `src/game/crowd/figure.ts` (`'ssn-crowd'` shader key only)
- **Game/Store Tests:** `tests/store.test.ts`, `tests/device.test.ts`, `tests/game.rules.test.ts`, `tests/game.ride.test.ts`, `tests/game.world.test.ts`.

### Agent 4 — UI Overlays, Theme, Boot Screen, Maps, Image Assets & Docs
**Owns (exclusive write access):**
- `index.html`, `public/favicon.svg`, `package.json` (`"name"` only)
- `src/ui/base.css`, `src/ui/game.css` (SSN Blue `#0b3d91` + Sandstone `#f4f1ea` + Gold `#d99b26` palette; remove `gate.webp` ref)
- `src/game/ui/**` (`Start.tsx` **keeping `sshivanshg` attribution**, `Explore.tsx`, `Hud.tsx`, `Journal.tsx`, `MapPanel.tsx`, `mapArt.ts`, `mapPins.ts`, `MiniMap.tsx`, `Minis.tsx`, `Options.tsx`, `Ride.tsx`, `Small.tsx`, `Talk.tsx`, `Tour.tsx`, `parts.tsx`)
- **Rishihood images to delete/replace:** `src/ui/gate.webp`, `src/game/ui/explore/*.jpg` (all 13 files), `docs/screenshot.jpg`
- Docs/metadata: `README.md`, `CONTRIBUTING.md`, `docs/OPEN-QUESTIONS.md`, `docs/research/map.md`, `.github/**`
- **UI/Map/Explore Tests:** `tests/game.map.test.ts`, `tests/game.explore.test.ts`.

### Important Cross-Agent Sync Notes
1. **`src/game/mini/quiz.ts` ↔ `src/interiors/blockA/failures.ts`**: Agent 3 creates `src/game/data/quiz.ts` and updates `quiz.ts` BEFORE Agent 2 deletes `src/interiors/blockA/` — zero build breakage!
2. **`src/world/site/ramps.ts` ↔ `src/game/data/rides.ts`**: Both keep exact `Ramp` interface `{ id, p, heading, w, len, h }`.
3. **`src/game/ui/Explore.tsx` ↔ `tests/game.explore.test.ts`**: Agent 4 owns both, so switching from `.jpg` glob to SVG/Canvas poster cards (or newly rendered SSN screenshots) stays atomically green.
4. **Build & Test Gate:** `vite.config.ts` `askEarly()` requires dynamic imports in `src/App.tsx` to stay named `world-*` and `stage-*` with a `.wasm` file. `npm run build` runs `node scripts/outlines.mjs && tsc --noEmit && vite build`; `npm test` runs `vitest run`. All 3 agents should coordinate final `npm test` + `npm run build` verification once all 3 land.

---

## 5. Known Rishihood Image Assets (MUST Remove / Replace)

| File | Size | Referenced By | Action |
|---|---|---|---|
| `src/ui/gate.webp` | 42 KB | `index.html` (`preload` + `#boot` bg), `src/ui/base.css` (`.stage` bg) | **DELETE.** Replace boot & `.stage` backdrop with SSN Blue + Sandstone CSS Clock Tower hero artwork / gradient. |
| `src/game/ui/explore/*.jpg` (13 files: `fest`, `fog`, `hoops`, `hunt`, `lap`, `library`, `mess`, `monsoon`, `pool`, `ride`, `room`, `stage`, `toss`) | ~310 KB total | `src/game/ui/Explore.tsx` (`import.meta.glob`), `tests/game.explore.test.ts` | **DELETE all 13.** Replace with SSN-themed procedural SVG/Canvas poster cards (or capture fresh SSN WebGL screenshots after build). Update `tests/game.explore.test.ts`. |
| `docs/screenshot.jpg` | 255 KB | `README.md` | **DELETE** (or replace with fresh SSN Campus World screenshot post-build). |
| `public/favicon.svg` | 361 B | `index.html` | **REPLACE** terracotta jali icon with SSN Blue `#0b3d91` + white Clock Tower/crest SVG. |

---

## 6. Post-Migration Leftover Verification Command

Run after Agents 2, 3, and 4 finish (must return zero unintended matches, allowing only `sshivanshg` footer attribution and `lim` `r1/r2` params):

```powershell
$pat = 'rishihood|sonipat|nh-44|bahalgarh|damru|pushpa|ashok goel|miyawaki|residency|\br1\b|learners arena|learners lounge|chai adda|kulhad|panini|ashtadhyayi|maheshwara|chola|maratha|vijaya|rajputana|haryana|samosa|best guess|28\.984|77\.0906|ru-campus|ru-3d|block-sw|block-se|block-ne|tower-|sports-block|gate 2|gate 1'
Get-ChildItem -Recurse -File | Where-Object { $_.FullName -notmatch '\\node_modules\\|\\dist\\' -and $_.Name -notin @('package-lock.json','SSN_MIGRATION_MAP.md') } |
  Select-String -Pattern $pat -CaseSensitive:$false
```
