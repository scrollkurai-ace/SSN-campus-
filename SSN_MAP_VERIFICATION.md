# Official SSN Campus Map — Verification Report (`SSN_MAP_VERIFICATION.md`)

**Project:** Back at SSN (`SSN Campus World`, unofficial alumni edition)  
**Repo:** `ru-campus-walk-main/`  
**Single source of truth:** `src/data/ssnMapLayout.ts` (derived from `src/data/ssnRealMap.json` + official SSN campus map image `media_1798562185687_eca27773.jpg`)  
**Clock Tower reference:** `media_1798562110206_736254e2.jpg`  
**Coordinate axes:** North = `-Z`, South = `+Z`, East (OMR Main Gate) = `+X`, West (Cricket Field / SNU) = `-X`, Origin `(0, 0)` = **Clock Tower Park** (`12.751669° N, 80.195754° E`, uniform scale `0.55×`, OSM data © OpenStreetMap contributors, ODbL 1.0)

---

## 1. Automated Gate Results

| Check | Result | Notes |
| --- | --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** (exit 0) | Fixed 10 `TS2352` JSON-tuple casts in `src/data/ssnMapLayout.ts`; 0 errors across repo |
| Leftover scan (`src, tests, scripts, public, index.html`) | **PASS** (0 real leftovers) | Only matches were the doc warning in `src/game/supabase.ts` (`never service_role`) and the 2 test regexes banning legacy strings |
| `npm test` (`vitest run`) | **PASS** — **25/25 files, 319/319 tests** (16.02 s) | Includes world contract, interiors, site walk/ground/corrections, SSN world/interiors, map, explore, rules, ride, kit budgets |
| `npm run build` (`node scripts/outlines.mjs && tsc --noEmit && vite build`) | **PASS** (exit 0, **4.66 s**) | Regenerated `docs/research/campus.geo.json` & `public/campus-outlines.json`; `dist/` = **3.72 MB** (incl. 1.57 MB Rapier WASM) |
| Live Browser Phase 3 (`/verify`) | **PAUSED (User Takeover)** | Stopped cleanly when you clicked **Stop** in the browser panel at `http://localhost:5183/`; dev server (`npm run dev`, port `5183`) left running for your session. No unverified browser claims recorded. |

---

## 2. Official Map Layout & Coordinate Alignment

All world meshes, colliders, roads, `SW_LAKE`, `DASH_LOOP`, `OUTDOOR_FINDS`, NPC crowd routes, audio emitters, and Mini-Map (`M`) / Full Map read from `src/data/ssnMapLayout.ts`.

- **Map bounds (`MAP_BOUNDS`):** `x: [-480, 615]`, `z: [-260, 265]` (`1095 × 525 m`, aspect `1095 / 525`) — displays both **SW Lake (`Kalavakkam Lake`)** in the bottom-left and **OMR / Thiruporur Bypass** (`x ≈ 505 / 590`) on the right.
- **Outer world (`OUTER_WORLD_BOUNDS`):** `x: [-580, 640]`, `z: [-320, 430]`, `camera.far = 2200` (`src/stage/Stage.tsx`).
- **Spawn:** `[444, BASE, -4.4]` heading `+PI/2` (looking straight west from OMR Main Gate past the animated Fountain toward Clock Tower Park).
- **Clock Tower monolith (`src/world/site/tower.tsx`):** Preserved intact — 26 m flat-crowned light-grey concrete monolith, 4 sweeping curved buttress legs, narrow dark vertical slits, top clock dials at `clockY = 22.6`, 7 concentric white amphitheatre steps, 4 curved green terraced planter arcs, `r = 14.4 m` salmon-terracotta outer apron, and unobstructed `FLAG_SPOT = [18, 22]`.
- **`Ashwins Store` clearance:** Shifted to `{ x0: -10, x1: 10, z0: -32, z1: -18 }` (center `[0, -25]`), leaving a **3.6 m walkway** north of the `r = 14.4 m` Clock Tower apron and clear of `Admin Block` (`x1 = -15.2`), `Central Library` (`z1 = -45.2`), and `Alumni Avenue` (`x0 = 19`).

### Official Sector Pin Table

| Sector | Landmark / Pin | Approx. `(x, z)` | Relative Verification vs Official Map |
| --- | --- | --- | --- |
| East (`+X`) | `SSN College Of Engineering` (Main Gate) | `(461.6, -4.4)` | Open palm- & flower-lined OMR entry (no gate fountain) |
| East (`+X`) | `School Of Advanced Career Education` (`sace`) | `(398.2, -53.7)` | NW of Main Gate (`sace.x < mainGate.x`) |
| East / NE | `SSN Incubation Foundation` (`ifound`) | `(363, -62)` | NE near OMR, east of Main Auditorium |
| NE (`+X, -Z`) | `SSN Staff Quarters` | `(273.6, -154.5)` | Far NE (`staffQuarters.z < mainAuditorium.z`) |
| NE (`+X, -Z`) | `Main Auditorium SSN` | `(256.2, -83.9)` | East of SoM, west of iFound |
| NE (`+X, -Z`) | `Main Canteen` | `(305.6, -102.8)` | East food wing near Main Auditorium |
| NE (`+X, -Z`) | `School Of Management SSN` (`som`) | `(181, -72)` | Between Clock Tower (`0`) and Main Auditorium (`256.2`) |
| Center | `Clock Tower Park & Central Fountain` | `(0, 0)` | Exact origin between CDC & Admin/Mech/M.E; monolith + animated multi-ring fountain (`OSM way/1435780750`) |
| Center | `Ashwins Store` | `(0, -25)` | Immediately north of Clock Tower Park (`z < 0`) |
| Center | `Central Library` | `(38.9, -65.4)` | Circular OSM footprint NE of Clock Tower |
| Center | `Mechanical` & `M.E Department` | `(-82.8, -8.2)` / `(-105.6, -17.5)` | SW/W of Clock Tower (`meDept.x < mechanical.x`) |
| Center | `Mech Grounds` (Evening Cricket) | `(-139, -7)` | Open grass/dirt pitch right beside Mechanical / M.E Dept |
| Center | `CSE Department SSN` & `IT Department` | `(88.1, 7.4)` / `(62.7, 8.3)` | Adjacent SE of Clock Tower (1.4 m gap), side & south signboards |
| Center | `Open Air Theater` (`oat`) | `(122, 62)` | SE of CSE, NW of Gents Hostel (`Instincts` stage) |
| SE / S | `Gents Hostel` & `Gents Hostel 5` | `(191.8, 76.9)` / `(257.2, 84.6)` | SE sector (`gentsHostel.x > oat.x`, `gh5.z > gh.z`) |
| South | `Electronics & Communication Engineering` | `(15.4, 57.3)` | South of Mechanical/Clock Tower axis |
| South | `Civil & EEE Department SSN` | `(34.8, 155.9)` | Real OSM `rel/19682650` — shared 5-storey Civil, EEE & Research Centre building |
| South | `Chemical Engineering` | `(115.8, 152.5)` | South of ECE, east of Civil |
| SE | `Bio Medical SSN` | `(166, 158)` | SE of Chemical Engineering |
| NW (`-X, -Z`) | `Ladies Hostel` | `(-37.6, -110.2)` | NW of Clock Tower & Ashwins Store |
| NW (`-X, -Z`) | `Sports Complex SSN` (+ Track/Courts) | `(-210.7, -19.4)` | West of Ladies Hostel |
| West | `Fresher's Block` | `(-186.2, 16)` | West of M.E Dept |
| SW | `SSN Mini Auditorium` | `(-181.6, 55.9)` | South of Fresher's Block |
| SW | `Physics & Chemistry Lab` | `(-154, 88)` | South of Mini Auditorium, overlooking SW Lake |
| West | `Shiv Nadar University` (`snu`) | `(-233, 10)` | West of Sports Complex & Fresher's Block, beside oval track |
| Far West | `SSN Cricket Field` | `(-352, -27.6)` | Far-west green oval beside SNU |
| SW Border | **`SW_LAKE` (`Kalavakkam Lake`)** | `x: [-562.9, -104.1], z: [39.2, 412.4]` | Real OSM reservoir (`osm-water-652944558`) behind Phys/Chem Lab & Cricket Field |

---

## 3. Feature Summary & Build Coverage

- **3D World:** 38 primary buildings (**22 enterable** with lazy-loaded `src/interiors/ssn/*` interiors + **16 OSM/secondary buildings** incl. `mech-annex` / `Mech Lab`), **34 `ROOMS`** (Civil Wing & EEE Wing joined inside `CIVIL_BLOCK`), **34 `PLACES`**, **42 `ROAD_SPLINES`**, open palm- & flower-lined OMR boulevard (no gate fountain), animated multi-ring **Central Clock Tower Fountain**, raised `SW_LAKE` water plane, instanced trees (`gulmoharBloom`, `cassiaBloom`, `neem`, `ashoka`, `palm`) & vibrant flower beds (`bushPink`, `bushYellow`, `bushCoral`, `bushWhite`, `bushPurple`, `shrubPalm`).
- **Living Campus & 5 Modes (`content-writer`):**
  - **Time-of-Day (`O` + HUD):** *Morning (8:00 AM)* rush from OMR Main Gate, *Golden Hour (5:30 PM)* with **Evening Cricket at Mech Grounds** (`E` to hit a sixer!), *Night (9:00 PM)* with **Night Fun at Clock Tower** (fireflies, seated friends circle, lit monolith & hostel windows).
  - **Procedural Ambient Audio (with Mute):** OMR highway traffic (`OMR_X = 505`), distance-faded Mech Grounds cricket/cheers, Ashwins & Main Canteen hum, Clock Tower night guitar/crickets, SW Lake breeze/lapping.
  - **Modes:** Free Roam, Ride (`Campus Dash`, `619.8 m`, 9 gates, 4 ramps incl. `mech-ramp` & `cricket-w`/`cricket-e`), Story (`4 Years in 5 Minutes`), Explore (`16` outings w/ `instincts` badge ID preserved), Guided Tour (`15` stops), Journal (`J`), Alumni Avenue plaques wired to live Supabase guestbook.
- **UI, Map & SEO (`ui-designer`):**
  - Official-layout Mini-Map & Full Map (`M`, `1095 × 525 m`, 34 clickable pins, blue `SW_LAKE`, green Cricket Field, OMR/Thiruporur Bypass, `619.8 m` Dash Loop).
  - Inline SVG Explore posters (incl. modern monolith `clock-tower` + `ashwins`, `lakefront`, `mini-auditorium`, `som`, `sace`).
  - `index.html`: `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:type`, `og:site_name`, `twitter:card/title/description`, plus updated modern monolith `#boot` SVG motif.
  - Attribution: clickable `sshivanshg` link + *"Unofficial SSN alumni project, not affiliated with or approved by SSN College of Engineering."*

---

## 4. Performance, Telemetry & Supabase Notes

- **60 FPS architecture:** Trees, lamps, benches, and background crowd (`<= 3` draw calls) use `InstancedMesh` / GPU-baked animation; interiors are code-split via lazy imports (`0.26–0.30 kB` wrappers each).
- **FPS telemetry note:** To inspect live FPS, draw calls, and triangle counts in your own browser, open DevTools Console on `http://localhost:5183/` (or your Vercel URL) and run `window.ru.report()`. (Automated browser sandbox cannot call `page.evaluate` on guest `window`.)
- **Supabase:** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` belong in `.env.local` and Vercel env vars (`plaque_memories` + `campus_dash_leaderboard`). **Never** put `service_role` or the Legacy JWT secret into client code or Vercel.
  > **Security reminder:** Rotate the `service_role` key and Legacy JWT secret that were pasted in chat earlier via **Supabase Dashboard → Project Settings → API / JWT Keys**.

---

## 5. Manual Phase 3 Checklist (Remaining After Browser Takeover)

1. Check **DevTools Console** at `http://localhost:5183/` for `0` runtime errors and `0` WebGL/Three.js warnings, and run `window.ru.report()`.
2. Press **`M`** to inspect the official layout (SW Lake bottom-left, Cricket Field far west, OMR/Bypass east, Clock Tower center, Ashwins north, OAT SE of CSE, Ladies Hostel/Sports Complex NW).
3. Test **Morning → Golden (Mech Grounds cricket + `E` sixer) → Night (Clock Tower fun + fireflies)** and walk along **SW Lake** behind Mini Auditorium / Physics & Chemistry Lab.
4. Test **Ride (`Campus Dash`)**, **Story**, **Explore (`X`)**, **Guided Tour**, and **Journal (`J`) → Community / Leaderboard** (verify HTTP 200).
5. Note on `build`: `vite build` reports a standard Vite chunk-size info notice for `stage-*.js` (`1.36 MB`, `371.6 kB` gzip) and the legacy `content` Tailwind notice — neither blocks Vercel deployment.

## 6. Vercel Deployment Ready

- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Env Vars:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- *(Keep `sshivanshg` credit & unofficial disclaimer intact.)*
