# Deployment Checklist — Back at SSN (GitHub + Vercel)

Follow these exact **3 steps** to push cleanly to GitHub and deploy live on Vercel.

## Step 1 — Verify & Push to GitHub

1. Confirm checks pass locally:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
2. Make sure `.env.local` is **NOT** staged or committed (`.gitignore` ignores `.env*` while keeping `.env.example` tracked):
   ```bash
   git status
   ```
3. Initialize (if not yet a git repo), commit, and push:
   ```bash
   git init
   git add .
   git commit -m "Launch Back at SSN — SSN Campus World"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

## Step 2 — Deploy on Vercel & Set Environment Variables

1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Vercel auto-detects `vercel.json` (**Framework:** `Vite`, **Build Command:** `npm run build`, **Output Directory:** `dist`).
3. Under **Project Settings → Environment Variables**, add these **exact two keys** (optional — only needed for the Alumni Memories Tree & Campus Dash Leaderboard):
   - `VITE_SUPABASE_URL` → `https://<your-project-ref>.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` → `sb_publishable_...`
4. Click **Deploy**.

> **CRITICAL SECURITY WARNING**  
> **NEVER** paste `service_role`, `sb_secret_*`, or your **Legacy JWT secret** into GitHub, `.env.example`, or Vercel `VITE_*` variables. Anything prefixed with `VITE_` is bundled publicly into browser JavaScript.  
> **If any privileged key was ever pasted into chat, screenshots, logs, or commits, rotate it immediately** in the Supabase Dashboard (`Project Settings → API Keys / JWT Settings`) before launching.

## Step 3 — Post-Deploy Smoke Check

1. Confirm [`supabase/schema.sql`](supabase/schema.sql) has been executed once in the Supabase SQL Editor (if using Alumni Memories Tree / Leaderboard).
2. Open the live Vercel URL on **desktop** and on a **phone (`375px–430px`)**:
   - Loading screen shows **`Opening the OMR Main Gate...`** cleanly without pull-to-refresh glitches.
   - Start screen, **Map (`M`)**, **Journal (`J`)**, **Explore (`X`)**, **Alumni Memories Tree**, and **Coffee** modal scroll cleanly with zero horizontal overflow.
   - Time-of-Day toggle switches cleanly across **Morning**, **Golden Hour**, and **Instincts Night** (floodlights + street lights on).
   - Touch controls show left joystick, right drag-look, SSN Blue **Interact**, contextual **Sit**, and **Dance** near OAT Instincts.
   - Deep-link refresh (e.g., reloading any route) returns `index.html` via `vercel.json` rewrite with no 404.
