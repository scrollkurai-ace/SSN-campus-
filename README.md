# Back at SSN — SSN Campus World & SNU Chennai

Walk the real OpenStreetMap layout of **SSN College of Engineering & Shiv Nadar University (SNU) Chennai** in Kalavakkam, OMR (`12.7517° N, 80.1958° E`), right in your browser on desktop, tablet, or phone. Includes the **4 Years in 5 Minutes** story, **Campus Dash** scooter loop, **19 SSN & SNU Explore memories**, playable cricket/football/basketball/tennis/shuttle sports, live OAT Instincts band, **UG Hostel Mess**, **Alumni Memories Tree** (optional Supabase), and a **Grab Me a Coffee** community modal.

> **Unofficial SSN alumni project**, not affiliated with or approved by SSN College of Engineering or SNU Chennai.  
> Built by **Balan P (Chemical Engineering, 2021–2025)** on the MIT-licensed open-source 3D campus engine originally created by **[sshivanshg](https://github.com/sshivanshg)** (Shivansh Gupta) and contributors.

## Highlights

- **Exact SSN + SNU Chennai Layout (`src/data/ssnRealMap.json`, `src/data/ssnMapLayout.ts`)**: Real-world projected campus featuring **38 map places**, department blocks (**CSE, IT, ECE, EEE, Mechanical, Chemical, Biomedical, Civil, Sciences & Humanities**), **SNU Chennai AB1**, lakes, OMR + Thiruporur Bypass, parks, and sports grounds.
- **Circular Bougainvillea Fountain Hub (`[0, 0]`)**: Lush pergola-ringed fountain courtyard at the heart of campus with crisp top-down map representation.
- **Clock Tower & Central Library (exact real placement)**: Iconic **Clock Tower** monolith & steps (`CT ↔ Central Library` accurately swapped/aligned), **Night Fun at Clock Tower** with warm lanterns & fireflies, and circular **Central Library**.
- **Main Gate Watchmen & ID Check**: Interactive OMR Main Gate security booth with uniformed watchmen and student ID verification.
- **Sri Ganapathy Temple**: Quiet roadside shrine near the campus entrance with procedural temple bell audio.
- **OAT Instincts Live Band & Dance Floor**: Open-Air Theatre festival stage with live band performance, lighting rigs, and an interactive **Dance** floor.
- **Mech Grounds Dual-Sport Pitch**: North pitch for playable **6-ball Cricket** (plus stumps, fielders & evening cheers) and South pitch for **5-a-side Football** with netted goals, diving keeper & celebration confetti.
- **Sports Corridor opposite Ladies Hostel**:
  - **Shuttle Complex**: Twin synthetic green badminton courts with playable timing-bar rally (`E`).
  - **Main Sports Complex**: Ground-floor hardwood **Indoor Basketball Stadium** (`3-Shot Challenge`) + walkable staircase up to the **Glass Top-Floor Campus Gym** (treadmills, squat rack, benches, workout stamina boost).
- **Premium Outdoor Stadiums & Courts**:
  - **Cricket Stadium**: Mowed grass-stripe oval, 22-yard clay pitch, sightscreens, covered Pavilion & tiered stands (`InstancedMesh` royal-blue/white seats + spectators), live `"SSN vs ALUMNI"` scoreboard, 4 floodlight towers, and playable **6-ball Alumni Super Over**.
  - **Football & Athletics Stadium**: 6-lane red-clay running track, FIFA mowed-stripe pitch, netted goals, covered North Main Grandstand & West sideline stand, perimeter LED boards, floodlights, and playable **5-kick Penalty Shootout**.
  - **Outdoor Basketball & Tennis Courts**: Playable hoops and timed tennis rallies across the OSM outdoor courts.
- **Hostel Mess (`UG Mess`)**: Open walk-in dining hall with spinning ceiling fans, mess worker, eating hostelers, interactive meal menu, and stamina buff.
- **Pathway Stone Benches & Living NPCs**: **30** stone benches along campus pathways with **10** unique seated **Sweets & Snacks** NPCs, strolling friend groups, and sit-down resting (`C`).
- **Night-Time Street Lights & Quick Time-of-Day**: Instant HUD toggle between **8:00 AM Morning Rush**, **Golden Hour at Clock Tower**, and **Instincts Night**, plus coastal Chennai rain/fog weather and a 1-click **Mute** button.
- **Campus Dash**: `619.8 m` ring-road scooter lap with gates, ramps, and canteen puffs & chai pickups.
- **Alumni Memories Tree (optional Supabase)**: Read & post memories across batches (`All Batches · Alumni Tree`, department & year filters) using `plaque_memories`, plus Top 50 Campus Dash leaderboard (`campus_dash_leaderboard`).
- **Grab Me a Coffee**: In-campus coffee boards and modal for voluntary community support to keep hosting online.
- **Cross-Device Ready**: Responsive safe-area UI, touch virtual joystick + right-side drag look, and adaptive mobile DPR / shadow scaling.

## Device & Browser Requirements

| Tier | Desktop / Laptop | Mobile / Tablet | Expected Experience |
|---|---|---|---|
| **Minimum** | Dual-core CPU, **4 GB RAM**, integrated graphics (Intel UHD / Vega), Chrome / Edge / Firefox / Safari (WebGL2 enabled) | **4 GB RAM** Android (Android 10+) or **iPhone 11 / SE (2020)+** (iOS 15+), Chrome or Safari | Smooth 30–45 FPS exploration with adaptive mobile quality |
| **Recommended (Best Experience)** | Quad-core CPU, **8 GB+ RAM**, modern integrated or dedicated GPU (Apple Silicon M1+, Intel Iris Xe, or GTX/RTX), 1080p+ display | **6 GB+ RAM** Android (Snapdragon 7xx/8xx or equivalent) or **iPhone 13+ / iPad Air+**, landscape mode | Locked **60 FPS**, full shadows, Golden Hour & Night lighting, and instant fast-travel |

### Tips for the Best Experience

- Open in **Chrome, Safari, or Edge** (if opening from WhatsApp/LinkedIn, tap *"Open in Browser"* for full-screen performance).
- Enable **Hardware Acceleration** in browser settings if the frame rate feels slow on a laptop.
- Use **Landscape Mode** on phones for the cleanest joystick + camera view, and turn on **Sound** for the OAT Instincts band, temple bell, and campus ambience.

## Controls

| Action | Desktop | Mobile / Tablet |
|---|---|---|
| Walk / Move | `W A S D` | Left-thumb virtual joystick |
| Look around | Mouse / drag | Drag on canvas (right side) |
| Talk / Use / Play sport | `E` | **Interact** button (SSN Blue) |
| Run / Scooter Boost | `Shift` | **Run / Boost** button |
| Jump / Scooter Drift | `Space` | **Jump / Drift** button |
| Sport action (Swing / Shoot / Rally) | `Space` or Click | Tap the **Sport HUD** action button |
| Change camera | `V` | **Camera** button |
| Sit on bench / steps | `C` | Contextual **Sit** button |
| Dance at OAT Instincts | OAT prompt / hotkey | Contextual **Dance** button (near OAT) |
| Scooter horn / Get off | `H` / `B` | **Horn** / **Get off** buttons |
| Explore / Map / Journal / Options | `X` / `M` / `J` / `O` | HUD buttons |
| Close panel / exit sport | `Esc` | `×` close button |

## Tech Stack

- **UI & Rendering:** React 19, Three.js (`0.187`), `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`
- **Physics & State:** `@react-three/rapier`, Zustand 5
- **Build & Test:** Vite 8, TypeScript 7, Vitest 5
- **Backend (optional):** Supabase (PostgreSQL + RLS via `VITE_SUPABASE_PUBLISHABLE_KEY` only)
- **Utilities:** `qrcode` (Coffee modal QR generation)

## Local Setup

Requires **Node.js 22+**.

```bash
npm install
npm run dev
```

Open `http://localhost:5183`.

### Verification Checks

```bash
npm run typecheck
npm test
npm run build
```

### Optional: Re-fetch OSM Map Data

```bash
node scripts/fetch-ssn-osm.mjs
```

### Optional: Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local` (already gitignored) to enable the **Alumni Memories Tree** and **Campus Dash Leaderboard**:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY_HERE
```

Then run [`supabase/schema.sql`](supabase/schema.sql) once in the Supabase SQL Editor.

> **Security:** Only put the **public publishable** key in `VITE_*` variables. **Never** commit `.env.local` or put `service_role`, `sb_secret_*`, or your Legacy JWT secret in client env vars.

## Deployment (Vercel)

Configured out of the box with [`vercel.json`](vercel.json) (Vite build, SPA rewrite, immutable `/assets/` cache headers, security headers). See **[`DEPLOYMENT_CHECKLIST.md`](DEPLOYMENT_CHECKLIST.md)** for the exact 3-step GitHub + Vercel launch guide.

## Architecture

| Folder | What is in it |
|---|---|
| `src/data` | Projected OSM layout (`ssnRealMap.json`) & official anchor coordinates (`ssnMapLayout.ts`) |
| `src/world` | Campus buildings, roads, lakes, `rooms.ts` (`38` places), Sri Ganapathy Temple, Clock Tower, Fountain & Instincts stage |
| `src/interiors/ssn` | Parameterized walkable department & landmark interiors |
| `src/kit` | Shared walls, doors, furniture, signage, instancing & materials |
| `src/game` | Story, quests, living NPCs, Sports Corridor, Cricket & Football Stadiums, Mech Grounds, Outdoor Courts, Hostel Mess, Gate Security, OAT Band, Stone Benches, Coffee Boards, Community UI & `SportHud` |
| `src/player` | Walking, cycling, scooters, camera & mobile `TouchControls` |
| `src/env`, `src/stage` | Sun position (`12.7517° N, 80.1958° E`), coastal weather, night lighting, adaptive shadows & procedural audio |
| `supabase` | Optional PostgreSQL schema & RLS policies (`schema.sql`) |

## Licence & Credits

Code is licensed under the **[MIT License](LICENSE)** — Copyright (c) 2026 **sshivanshg** (Shivansh Gupta) and contributors, and Copyright (c) 2026 **Balan P**.  
Campus map data is derived from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [docs/research/map.md](docs/research/map.md).  
Institution names and campus landmarks belong to their respective owners.
