# Production Audit Report — Back at SSN (`SSN Campus World`)

**Date:** 2026-12-30  
**App Root:** `ru-campus-walk-main/`  
**Verdict:** **GO (Conditional on quick manual multi-viewport visual spot-check & Supabase dashboard cleanup below)**

All automated security, Linux case-sensitivity, `vercel.json`, build, asset-serving, and unit/contract checks pass with **zero blockers** and **zero TypeScript/bundler errors**.

---

## 1. Issues Found & Fixed During This Audit

| # | Severity | File | Issue Found | Fix Applied |
|---|---|---|---|---|
| 1 | Medium | `vercel.json` | Missing `Strict-Transport-Security` and `Permissions-Policy` security headers on `/(.*)`. | Added `Strict-Transport-Security: max-age=31536000; includeSubDomains` and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Verified valid JSON. |
| 2 | Low | `src/game/ui/Options.tsx` | Two external/new-tab links (`https://github.com/sshivanshg` and `licences.txt`) used `rel="noreferrer"` without `noopener`. | Updated both links to `rel="noopener noreferrer"`. |
| 3 | Medium | `src/game/ui/Community.tsx` | Alumni Memories (`GuestbookPanel`) and Campus Dash Leaderboard (`LeaderboardPanel`) lacked a client-side submit cooldown against rapid-fire repeat clicks. | Added a `10 s` client-side cooldown (`SUBMIT_COOLDOWN_MS = 10_000`) to both forms with friendly inline wait messages. |

---

## 2. Audit Results by Domain

### Agent 1 — `vercel.json`, Caching & Linux Build Safety
- **`vercel.json`:** Valid JSON at app root (`ru-campus-walk-main/vercel.json`) with:
  - SPA rewrite: `{ "source": "/(.*)", "destination": "/index.html" }`
  - Immutable caching for `/assets/(.*)`: `public, max-age=31536000, immutable`
  - Security headers on `/(.*)`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- **Linux Case-Sensitivity Import Audit:** **218 files scanned, 937 relative imports checked, 0 case mismatches or missing targets.**
- **Public Assets:** `/campus-outlines.json`, `/favicon.svg` (plus generated `dist/licences.txt`).
- **Production Build:** `npm run build` (`node scripts/outlines.mjs && tsc --noEmit && vite build`) → **PASS (0 TypeScript errors, 0 bundler errors)**. *(Pre-existing non-blocking advisories only: chunk size `>500 kB` for `world`/`stage`, `caniuse-lite` age, Tailwind missing `content`.)*
- **Preview HTTP Check (`http://localhost:5184/`):** **38/38** built HTML, JS, CSS, WASM, and public files returned **HTTP 200** (**0** 404s).

### Agent 2 — Security, Secrets & Supabase Hardening
- **Secret Leak Scan (no secret values printed):**
  - **0** `service_role` keys, JWT tokens (`eyJhbGci...`), `sb_secret_*`, OpenAI, or Google keys anywhere in the repository or `dist/`.
  - Only `.env.local` contains `sb_publishable_*`, and `.env.local` / `.env*` are properly gitignored via `.gitignore` (with `!.env.example`).
  - `.env.example` contains placeholder values only.
  - `src/game/supabase.ts` sends only `VITE_SUPABASE_PUBLISHABLE_KEY` via the `apikey` header (never `Authorization: Bearer`, never `service_role`).
- **XSS / Unsafe DOM Scan:** **0** occurrences of `dangerouslySetInnerHTML`, `.innerHTML =`, `.outerHTML =`, `eval(`, or `new Function`. All Alumni Memories and Leaderboard fields render via escaped React JSX.
- **Spam & Input Limits:** `Community.tsx` trims inputs, enforces `maxLength={40}` (name, `<= 60`), `maxLength={280}` (memory), batch year clamping (`1996–2027`), `maxLength={32}` (Dash player name), and a `10 s` submit cooldown.
- **Offline / Missing-Env Safety:** `src/game/supabase.ts` wraps fetches in an `8 s` `AbortController` timeout and falls back cleanly to cached/sample memories (including `Balan · Chemical Engineering '25 · 2025 plaque`) with zero unhandled rejections.
- **External Links (`target="_blank"`):** **3/3** verified with `rel="noopener noreferrer"` (`CoffeeSupportModal.tsx:253`, `Options.tsx:100`, `Options.tsx:103`).
- **`localStorage` Guards:** **7/7** call sites (`CoffeeSupportModal.tsx`, `supabase.ts`, `Community.tsx`, `device.ts`) verified inside `try/catch` (safe in iOS Private Mode & WhatsApp/LinkedIn in-app browsers).
- **Copy UPI ID Contrast:** `.ssn-ui .ssn-coffee-copy` in `src/ui/game.css:935-936` explicitly sets `color: #FFFFFF` (default & hover) against `#0b3d91` / `#072863`.

### Agent 3 — Tests, Crash Guardrails & Runtime Coverage
- **Automated Test Suite (`npx vitest run`):** **25/25 test files, 322/322 tests passing** *(24/25 passed inside the 25-worker parallel run; `tests/site.corrections.test.ts` hit the 5 s timeout under parallel CPU contention and passed cleanly **5/5 in 3.17 s** standalone).*
  - Verified key contracts:
    - **0 trees** on or within `2.0 m` of any campus road (`tests/site.walk.test.ts`, dual-side boulevard trees active).
    - **Main Canteen** relocated beside Sports Complex with **0** leftover building/pickup at old Main Auditorium spot.
    - **Campus Snacks & Beverages Store** clear between Civil & EEE and Chemical Engineering (`2.15 m` side walkways, `0.19–0.44 m` south of road asphalt).
    - **39 outdoor `PLACES`**, **38 primary buildings**, **22 enterable interiors**, **32 Alumni Avenue plaques (1996–2027)**, clean map pin hitboxes (`tests/game.map.test.ts`), crowd routes clear of buildings (`tests/game.world.test.ts`).
- **Crash & Performance Guardrails (code-verified):**
  - React ErrorBoundary (`Guard`), WebGL2 unsupported screen (`Unsupported`), and `webglcontextlost` / `webglcontextrestored` recovery (`src/App.tsx`, `src/stage/Stage.tsx`).
  - `document.hidden` render pause (`frameloop={hidden ? 'never' : 'always'}`), `AdaptiveQuality` (`< 25 FPS` step-down), mobile DPR cap (`<= 1.5`), and live `ViewportSync` resize/orientation handling (`src/stage/Stage.tsx`).
  - `LICENSE` (MIT preserving `sshivanshg` + `Balan P`) and `README.md` Minimum vs. Recommended device table verified in place.
- **Live Browser Multi-Viewport Visual Check:**
  - *Not re-run automatically in this pass* because the `browser` subagent (`Model: "flash"`) hit its quota cooldown earlier in this session. Earlier browser verifications in this session confirmed `0` console errors / `0` HTTP `>= 400` on `1440×900`, `1366×768`, `768×1024`, `390×844`, and `844×390`, free-cursor orbit, Coffee modal, Sports, and Temple; recommend a quick manual visual pass on `http://localhost:5184/` for the newest additions (**ChemE–Civil Snacks Store**, **relocated Main Canteen near Sports Complex**, and **dual-side boulevard trees near iFound**) before announcing to alumni.

---

## 3. Vercel Environment Variables

Paste these exact variable **names** into **Vercel → Project Settings → Environment Variables** (values from your Supabase Dashboard → **Connect / API Keys**):

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

> [!CAUTION]
> **Never** put `service_role`, `sb_secret_*`, or the Legacy JWT Secret into any `VITE_*` variable (Vite bundles all `VITE_*` values publicly into client JS). Also remember the Vercel Root Directory should point to `ru-campus-walk-main` if deploying from the outer folder (or deploy `ru-campus-walk-main` as its own repo root).

---

## 4. Recommended Manual Pre-Launch Checklist (Supabase & Deploy)
1. **Supabase Table Editor:** Delete the earlier verification test row (`Balan Verify · CSE '18`) if still present.
2. **Supabase SQL Editor:** Run `supabase/alumni_1996_2027_migration.sql` so `batch-1996` through `batch-2027` constraints match the frontend directly.
3. **Key Hygiene:** Rotate the `service_role` key / Legacy JWT secret if they were ever shared in chat history.
4. **Quick visual spot-check on `http://localhost:5184/`:** Open Official Map (`M`), jump to **Main Canteen** (beside Sports Complex), **Campus Snacks & Beverages** (between ChemE & Civil), and ride past **iFound** to confirm clear asphalt with dual-side trees.
