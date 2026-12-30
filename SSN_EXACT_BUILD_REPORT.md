# SSN & SNU Chennai Exact-Layout Build Report

**Project:** *Back at SSN — SSN Campus World & SNU Chennai (Alumni Edition)*  
**Directory:** `c:\Users\Ragu\Downloads\SSN campus\ru-campus-walk-main`  
**Build Date:** 2026-12-29  
**Deployment Target:** Vercel (`dist/` static output, `vercel.json` ready)

---

## 1. Real-World Map Accuracy (Phase 1 — OpenStreetMap Overpass)

Both bounding boxes were queried live against the OpenStreetMap Overpass API via [`scripts/fetch-ssn-osm.mjs`](scripts/fetch-ssn-osm.mjs):

| Bounding Box | Coordinates | Overpass Result |
|---|---|---|
| **Kalavakkam (Actual SSN & SNU Chennai)** | `12.7450..12.7610° N, 80.1880..80.2060° E` | **MATCHED** — `way/128920944` (198 OSM elements) |
| Prompt Bbox (Kelambakkam area, ~10 km north) | `12.8350..12.8460° N, 80.1480..80.1610° E` | 0 campus hits |

### Projection & Extracted Counts (`src/data/ssnRealMap.json`, 186.1 KB)
- **Origin (`[0, 0]` — Clock Tower & Central Fountain Plaza `way/1435780750`):** `12.751669° N, 80.195754° E`
- **Sun & Sky Coordinates (`src/env/sun.ts`):** `LATITUDE = 12.7517° N`, `LONGITUDE = 80.1958° E`
- **Uniform Scale:** `0.55` (`1706 × 822 m` raw → `938.3 × 452.0 m` playable bounds: `x ∈ [-439.2, 499.1]`, `z ∈ [-247, 205]`)
- **Map Viewport (`MAP_VIEW`):** `970 × 485 m` (`x ∈ [-455, 515]`, `z ∈ [-265, 220]`, exact `2:1` aspect ratio)
- **Buildings:** **56 real OSM footprints** — **18 enterable core buildings** (26 rooms across all 9 SSN departments: CSE, IT, ECE, EEE, Mechanical, Chemical, Biomedical, Civil, Sciences & Humanities; SNU Chennai AB1; circular Central Library; Main & Mini Auditoria; SSN Incubation Foundation; Main Canteen; Boys' & Girls' Hostels; Indoor Stadium) + **38 extruded polygon shells** with colliders & signboards (GH1–5/PG/Intl/Mega, LH1–8, Admin, CDC, CSE Annex, SNU AB2, UG/PG Mess, Ashwin's, Juice Kiosk, Campus Store, Staff Quarters)
- **Infrastructure:** **42 curved road/walkway splines** (incl. OMR Highway east edge `x ≈ 485`, East Main Gate `[461.6, -4.4]`, Entry Fountain `[426, -4.4]`, visual speed breakers), **2 real Kalavakkam lakes/reservoirs**, **3 parks**, **2 parking lots**, **7 OSM sports pitches** + **Mech Grounds** (`[-158..-120, -34..16]`), **Alumni Avenue** (`[19..168, -42..-30]` with 6 batch plaques `1996–2016`), and **East Campus Lawn Instincts/Invente Stage** (`[332, 0, -88]`)
- **Campus Dash Loop:** `619.8 m` counterclockwise loop along real OSM roads (9 gates, 4 ramps incl. `cricket-w`/`cricket-e`, 18 puffs & chai pickups, medals `[42, 55, 78] s`)
- **ODbL Export:** `scripts/outlines.mjs` regenerates `docs/research/campus.geo.json` and `public/campus-outlines.json` directly from `src/data/ssnRealMap.json`

---

## 2. Living Campus & Time-of-Day Features

- **Evening Cricket at Mech Grounds (`src/game/scene/EveningCricket.tsx`):** Active during Golden Hour (`16.5–19.2`); instanced bowler run-up, batsman swing, keeper, fielders, cheering sideline friends, stumps, parabolic ball arc, and interactive `E` (*"Join match / Hit a sixer!"* → lofted sixer arc + cheer audio + `+25 XP` toast).
- **Night Fun at Clock Tower (`src/game/scene/ClockTowerNight.tsx`):** Active at Night (`>= 18.75` or `< 4.5`); glowing golden fireflies, circle of friends seated on the Clock Tower Park south lawn around a warm lantern light, respects `:root[data-calm]` / `prefersReducedMotion()`.
- **Living Crowd (`src/game/data/crowd.ts`, `src/game/crowd/`):** GPU-baked skeletal animation in **≤ 3 draw calls** — morning east-gate rush, strolling couples on Alumni Avenue & Clock Tower Park, friend groups at departments/canteen/food stalls, seated students on benches & hostel steps, Mech Grounds spectators, and Instincts fest crowd.
- **Procedural Ambient Audio (`src/env/audio.ts`):** OMR traffic along east edge (`OMR_X = 485`) with E–W stereo pan, coastal birds, Golden Hour cricket cheers & canteen hum, Clock Tower night acoustic guitar arpeggios & soft chatter, 1-click **Mute** on HUD.
- **HUD Quick Time-of-Day Switcher (`src/game/ui/Hud.tsx` & `Options.tsx`):** Instant 1-click toggle between *Morning (8:00 AM)*, *Golden (5:30 PM)*, and *Night (9:00 PM / Instincts Night)* plus *Mute*.
- **Supabase Community Features (Optional, Client-Safe):** Live **Alumni Avenue Guestbook** (`plaque_memories`) and **Campus Dash Leaderboard** (`campus_dash_leaderboard`) wired via `sb_publishable_*` key only (strict RLS in `supabase/schema.sql`).

---

## 3. Verification Results (Phase 3 `/verify`)

| Gate | Status | Result |
|---|---|---|
| **Unit & Contract Tests (`npm test`)** | **PASS** | `25/25` test files, **`331/331` tests passed** |
| **TypeScript + Outlines + Vite Build (`npm run build`)** | **PASS** | **0 errors**, built cleanly (`dist/` total **3.69 MB uncompressed**) |
| **Browser Console & Network (`http://localhost:5183/`)** | **PASS** | **0 console errors**, **0 uncaught exceptions**, **0 WebGL errors**, **0 failed requests** (`50/50` OK; Supabase `plaque_memories` & `campus_dash_leaderboard` HTTP `200`) |
| **Key Landmarks (via Map `M` Fast Travel)** | **PASS** | All 8 verified with zero falling/clipping/stuck spots: OMR Main Gate, Main Gate Fountain, Clock Tower Park, Mech Grounds, Main Canteen, Boys' Hostels (GH), Indoor Stadium, SNU Chennai |
| **Time-of-Day Transitions** | **PASS** | Verified *Morning* → *Golden Hour* (**Mech Grounds Cricket** + pressed `E` for sixer & `+25 XP`) → *Night* (**Clock Tower fireflies/lawn circle** + **Instincts Main Stage**) → *Morning* |
| **Exact Real-OSM Map (`M`) & Explore (`X`)** | **PASS** | 970×485 map with 2 lakes, 42 road splines, 56 building polygons, 28 pins; all **15** inline SVG Explore poster cards render cleanly (0 broken images) |
| **All 5 Modes** | **PASS** | Guided Tour (15 stops), Story (*4 Years in 5 Minutes*), Explore (15 stops), Free Roam, Ride (*Campus Dash*, `619.8 m`, 9 rings, 18 puffs) |
| **Stale Copy Check** | **FIXED** | Updated `src/game/ui/Community.tsx` leaderboard description from `"756 m"` → `"619.8 m"` |

---

## 4. Performance & Bundle Footprint

| Metric | Value | Budget |
|---|---|---|
| Total `dist/` uncompressed size | **3.69 MB** (`34` files) | `< 10 MB` |
| `index` JS | 218.0 KB raw (~70.5 KB gzip) | — |
| `world` JS | 282.8 KB raw (~102.8 KB gzip) | — |
| `stage` JS | 1,311.0 KB raw (~367.5 KB gzip) | — |
| `rapier_wasm3d_bg.wasm` | 1,532.6 KB raw (~592.3 KB gzip) | — |
| Crowd draw calls (design) | `≤ 3` GPU-baked instanced meshes | `< 250` total |
| Foliage / lamps / benches / fireflies / props | Instanced via `Props` / `InstancedMesh` / `Points` | 60 FPS target |
| Camera clip plane (`Stage.tsx`) | `far = 1800` (covers 938 m campus + Kalavakkam lakes) | — |

> **Verification Note (FPS Telemetry):** Automated `window.ru.report()` numeric FPS / draw-call / triangle polling requires `page.evaluate`, which is disabled inside the isolated Web Worker browser verification sandbox. Visual playback across all 8 landmarks and time-of-day transitions was smooth with zero WebGL warnings or stalls. To read exact numbers on your own hardware, open DevTools Console on `npm run dev` and run `window.ru.report()`.

---

## 5. Vercel Deployment Readiness

- **Framework:** Vite (`vercel.json` configured with `npm run build` → `dist`, immutable `/assets/` cache headers, `nosniff`, `Referrer-Policy`).
- **Environment Variables (Vercel → Settings → Environment Variables):**
  - `VITE_SUPABASE_URL` — `https://qhakxuzmbjareizyueyt.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY` — publishable key (`sb_publishable_*`) **only** (never `service_role` or the Legacy JWT secret).
- **Security Reminder:** Rotate the `service_role` key and Legacy JWT secret previously shared in chat via **Supabase Dashboard → Settings → API**.
- **Attribution:** Original 3D engine by **[sshivanshg](https://github.com/sshivanshg)** (MIT); map outlines © **OpenStreetMap contributors** (ODbL 1.0); unofficial SSN alumni project disclaimer retained on Start & Options screens.
