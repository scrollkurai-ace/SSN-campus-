# Visual Repair & Realism Upgrade Report (`VISUAL_REPAIR_REPORT.md`)

**Date:** 2026-12-29  
**Project:** Back at SSN (`SSN Campus World`, unofficial alumni edition)  
**Audit source:** `VISUAL_FIX_AUDIT.md`  
**Preserved real-world corrections:** No fountain at OMR Main Gate (animated **Central Fountain** sits in Clock Tower Park between `CDC` and `Admin/Mech/M.E`), **`IT Department`** beside **`CSE Department`** (`1.4 m` gap), **`Civil & EEE Department`** sharing one 5-storey building (`OSM rel/19682650`), modern flat-crowned light-grey concrete monolith Clock Tower (`clockY = 22.6`), Sweets & Snacks unified `AvatarRig` NPCs, and updated `Start.tsx` footer.

---

## 1. Root-Cause Visual Bugs Fixed

| # | Area | Root Cause | Fix Applied |
| --- | --- | --- | --- |
| 1 | **16 non-enterable OSM buildings** (`src/world/site/osmCampus.ts`) | `stone`, `paint` band, and `glass` ribbon extruded from the identical polygon (`0.000 m` offset), roof overlapped top band, no `-0.2` foundation plinth, mixed CW/CCW winding (`45` CW vs `11` CCW), rough AABB colliders on L/U footprints (`gh5`, `gh2`, `pg-mess`, `cdc`, `admin`). | Added `ensureCCW()` + miter-clamped outward `offsetPolygon()`: plinth `-0.20..0.25` (`+0.15 m`), stone `0..h`, base stripe `+0.06 m`, per-floor glass `+0.07 m` with mullions/sills/lintels `+0.11 m`, spandrels `+0.09 m`, cornice `+0.12 m`, roof parapet `h+0.02..h+0.30` (`+0.18 m`), and tight `polygonColliders()` (`168` colliders, courtyards open). |
| 2 | **22 enterable buildings** (`src/world/ssnShell.ts`) | Base stripe flush at `half+0.00`, glass band only `0.01 m` off wall, fascia back inside wall, roof intersecting fascia, portico `lampPool` floating at `y = 0.18`, and bare upper boxes. | Plinth grounded `-0.22..BASE` (`+0.18 m`); proud base stripe (`half+0.07`); per-bay recessed framed upper-floor windows (`half+0.06` backplate, `half+0.095` glass, `half+0.13` mullion/sill/lintel); spandrels (`half+0.11`); sun-breaker fins (`half+0.20`); projecting hostel balconies + steel railings on `gents-hostel` & `ladies-hostel`; fascia cleanly separated from roof slab (`y: H+0.32`); portico `lampPool` lowered to `y = 0.078`; entrance steps grounded to `-0.20`; `signMount` offset `out = 0.46`. |
| 3 | **Roads & junctions** (`src/world/site/osmRoads.ts`) | Coplanar square bend caps flickered on every curved road; `osm-road-525641240` clipped `GH 5` AABB. | Replaced bend boxes with `y - 0.002` junction discs (`r = width * 0.495`); enforced strict Y layering (`ground 0.000 < highway 0.032 < ring/primary 0.042 < walkway 0.052 < approach boulevard 0.060 < Alumni Ave 0.064 < speed breakers 0.076 < dashes 0.084`). Skirted `osm-road-525641240` west to `x = 236.0` clearing `GH 5`. |
| 4 | **Clock Tower apron, walls, gates, buses & skyline** (`tower.tsx`, `walls.ts`, `gates.ts`, `shells.ts`, `structures.ts`) | Apron rings below nearby roads (`0.015..0.032`), walls/gates starting at `0`, bus stripe/glass `0.01–0.02 m` apart, OMR skyline glass `+0.3 m` at 650 m. | Lifted apron to `0.066 / 0.070 / 0.074` (walk strips `0.080`, `lampPool` `0.078`, `DECK_Y = 1.05` synced to `Fountain.tsx`, `clockY = 22.6`); grounded walls/piers/cabins/pots to `-0.20`; separated bus body (`2.50`), blue band (`2.62`), glass (`2.68`) + grounded wheels; widened skyline glass offset to `+0.9 m`/side. |
| 5 | **Realistic PBR & grass** (`src/kit/materials.ts`, `layers.ts`, `surface.ts`, `Ground.tsx`) | Neon-bright lawn tints (`G > 1.0`), slightly glossy matte materials. | Matte/satin PBR calibration (`brick 0.86`, `stone 0.78`, `concrete 0.84`, `plaster 0.85`, `road 0.84`, `approach 0.82`, `asphalt 0.88`, `grass/earth 0.90`, `timber 0.76`, `paint 0.72`, `glass 0.16/0.12`, `water 0.18/0.12`, `steel 0.36/0.68`, `chrome 0.24/0.80`); natural coastal Chennai grass tints; courts `0.048`, pitches `0.055`, lines `0.082–0.087`, `SW_LAKE` water `0.09` over bank `0.02`. |
| 6 | **Lighting, ACESFilmic exposure & shadows** (`driver.ts`, `Environment.tsx`, `SunLight.tsx`, `quality.ts`) | `env.exposure` still tuned for AgX (`1.28–1.60`, up to `2.88` indoors → blown-out whites under ACESFilmic); `shadow-normalBias` scaled up to `0.075`; `PCFShadowMap` instead of `PCFSoftShadowMap`. | Recalibrated exposure to `mix(0.98, 1.16, night) * (1 + 0.42 * adapted * (1 - night))` clamped `[0.88, 1.45]`; matched `FogExp2`; enforced `PCFSoftShadowMap`, `2048×2048` shadows on medium/high (`1024` low), `shadowReach 52/72/92`, `shadow-bias=-0.0004`, `shadow-normalBias=0.03`, and gentle ambient ground bounce floor (`0.24` day / `0.08` night). |
| 7 | **Camera precision, bounds & WebGL recovery** (`Stage.tsx`, `camera.ts`, `Player.tsx`, `App.tsx`) | `camera.ts` reset `near = 0.1` against `far = 2200` (`22,000:1` depth ratio → distant z-fighting); `FALL_LIMIT = -5`. | Tightened `near = 0.20`, `far = 1500` (`7,500:1` ratio, ~3× sharper while keeping `player-motor` room-corner invariant intact); smoothed wall-collision damping; tightened `FALL_LIMIT = -3` with `Number.isFinite` guards & `WORLD_SAFETY_BOUNDS`; added `componentDidCatch` and kept `<Stage>` mounted hidden during `webglcontextlost` for seamless `webglcontextrestored`. |
| 8 | **Live-browser polish catches** (`ssnMapLayout.ts`, `data.ts`, `rooms.ts`, `explore.ts`, `crowd.ts`, `ClockTowerNight.tsx`) | `mech-ramp` at `[-139, 0, 12]` overlapped `mech-cricket` spawn & sideline NPC; foreground tree clipped `CSE DEPARTMENT` sign; Clock Tower spawn `[0, 0.15, 18.5]` sat too close to monolith; right-lawn student used chair-sitting `read` pose (floating mid-air); night-only `Talk to Jalebi` prompt showed in daytime. | Moved `mech-ramp` to `[-154, 0, 22]` and `mech-cricket` spawn to `[-139, 0.1, 16]`; flanked `IT`/`CSE` signage trees at `[46, 32]` & `[105, 32]`; pulled `clock-tower`/`fountain` spawns back to `[0, BASE, 28]`; switched right-lawn student to cross-legged `ground` pose; hid `night:jalebi` interactable at `y = -1e4` during daytime. |

---

## 2. Final Verification Results

| Gate | Result | Details |
| --- | --- | --- |
| Full test suite (`npm test`) | **PASS** | **25/25 files, 320/320 tests** (after `mech-ramp` & visual repair pass) |
| Post-polish targeted tests (`game.world`, `game.rules`) | **PASS** | **2/2 files, 39/39 tests** (`crowd.ts` + `ClockTowerNight.tsx` edits) |
| Production build (`npm run build`) | **PASS** | `node scripts/outlines.mjs && tsc --noEmit && vite build` — **0 errors**, **4.82 s**, **`dist/` = 3.73 MB** |
| Live Browser Pass 1 (all zones & 3 moods) | **PASS** (console `0`, network `50/50` HTTP `200`) | Verified Main Gate, Clock Tower & Central Fountain, CSE/IT/OSM shells, Ladies/Gents Hostels, Main Canteen, Main Auditorium, SW Lake, Mini Auditorium, SNU, Morning, and Night (caught `mech-ramp` clip & CSE tree). |
| Live Browser Pass 2 (targeted re-verify) | **PASS** (console `0`, network `50/50` HTTP `200`) | Verified Mech Grounds Golden Hour (zero clipping), unobstructed `CSE DEPARTMENT` sign, and Clock Tower Park wider `[0, 0.15, 28]` framing (`final_step_14.png` caught the `read -> ground` pose & daytime `Jalebi` prompt, both subsequently fixed and rebuilt). |

> **Telemetry note:** The automated browser sandbox cannot run `page.evaluate` on guest `window`, so React/WebGL console warnings and `window.ru.report()` numeric FPS/draw-call counters should be checked once in your local DevTools Console (`npm run dev` → `http://localhost:5183/` → `window.ru.report()`).  
> **Minor framing note:** At the default third-person camera pitch from `[0, 0.15, 28]`, the top crown of the 26 m Clock Tower monolith extends slightly above the top viewport edge — looking up slightly with the mouse shows the full crown cleanly.

## 3. Ready for Vercel Deployment

- **Framework Preset:** Vite
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Env Vars:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key only — never `service_role` or Legacy JWT secret).
