# TERRAVA — Internal Operating Manual

> This document is your personal guide to running, understanding, and evolving TERRAVA.
> It assumes you are the sole developer and operator. Nothing is skipped.

---

## SECTION 0 — WHAT THIS APP IS (Mental Model)

### The System in Plain English

TERRAVA is a territory-based running game. Runners physically move through a city, and every 100m x 100m patch of ground they cross gets "captured" as their territory on a digital map. Other runners can contest and steal that territory. It turns running into a competitive, visual, city-scale game.

**Frontend (Next.js 14 + TypeScript)**
The entire user interface. It runs in the browser. Built with the App Router pattern, so every folder under `src/app/` is a URL route. Pages inside `(main)/` are protected (require login). Pages inside `(auth)/` are public (login, signup). The `api/` folder contains server-side endpoints that handle all database writes.

**Tailwind CSS + shadcn/ui**
All styling. Tailwind provides utility classes. shadcn/ui provides pre-built components (Button, Card, Dialog, etc.) that are actual source files in `src/components/ui/` — not an npm package. You own these files and can edit them.

**Framer Motion**
Handles animations — page transitions, tab indicators, confetti-like effects on level up.

**Backend (Supabase)**
Supabase provides three things:
1. **Authentication** — Email/password signup and Google OAuth. Supabase manages sessions, tokens, and the `auth.users` table. You never store passwords yourself.
2. **Postgres Database** — All app data lives here: profiles, runs, cells, clubs, competitions. The PostGIS extension adds geographic data types so cells can have real polygon geometry.
3. **Row Level Security (RLS)** — Every table has policies that control who can read/write what. Even if someone gets your anon key, they can only access what the policies allow.

**Mapbox GL JS**
Renders the dark-themed interactive map. Cells are drawn as colored polygons on top of the map. The map fetches cell data from your API based on the visible area (bounding box). Mapbox is a paid service but has a generous free tier (~50,000 map loads/month).

**Territory Logic (the core game mechanic)**
The map is divided into a grid of ~100m x 100m cells. Each cell has a deterministic ID based on its latitude/longitude position. When a runner's GPS path crosses through a cell, that cell gets processed:
- If unowned → runner claims it immediately.
- If owned by someone else → a "claim" record is created for that day.
- If the contesting runner has claims on 3 different calendar days → they steal ownership.

### Data Flow: User Signs Up

```
Browser → Supabase Auth (creates auth.users row)
                ↓
        Database trigger fires (handle_new_user)
                ↓
        Creates row in public.profiles (id matches auth.users.id)
                ↓
        Browser redirects to /play
                ↓
        Middleware checks auth → user exists → allows access
```

### Data Flow: User Starts a Run

```
Browser → calls navigator.geolocation.watchPosition()
                ↓
        GPS coordinates stream in every ~2 seconds
                ↓
        Frontend accumulates points in a path[] array
                ↓
        Map shows a green polyline in real-time
                ↓
        Stats (distance, duration, pace) update live from path[]
```

Nothing is saved to the database during the run. All data lives in browser memory. If the browser crashes, the run is lost. This is intentional for MVP simplicity.

### Data Flow: User Stops a Run

```
Browser → POST /api/run/stop { run_id, path[], started_at, ended_at }
                ↓
        API authenticates user via Supabase session cookie
                ↓
        API calculates: distance (haversine), duration, pace
                ↓
        API saves run to `runs` table
                ↓
        API computes which cells the path touches (cellsTouchedByPath)
                ↓
        For EACH cell:
          - If cell doesn't exist in DB → create it + assign owner
          - If cell exists but unowned → assign owner
          - If cell owned by someone else → create/update claim record
          - If claim count ≥ 3 days → steal cell, create activity
                ↓
        API calculates XP: 10/km + 2/new cell + 5/steal
                ↓
        API updates profile XP and level
                ↓
        API creates activity feed entry
                ↓
        Returns summary to browser → shows completion dialog
```

### Data Flow: Territory Gets Captured

The cell processing happens inside `/api/run/stop`. The key logic:

```
For each cell_id touched by the run path:
  1. Look up cell in `cells` table
  2. If not found → INSERT with owner_id = runner, create polygon geometry
  3. If found and owner_id is NULL → UPDATE owner_id = runner
  4. If found and owner_id = runner → skip (already yours)
  5. If found and owner_id = someone else:
     a. UPSERT into cell_claims (cell_id, user_id, today's date)
     b. COUNT distinct claim_dates for this cell+user
     c. If count >= 3 → UPDATE cells SET owner_id = runner (STEAL)
```

### Things You Should NEVER Touch Casually

| Area | Why |
|------|-----|
| `src/lib/geo/constants.ts` (LAT_STEP, LNG_STEP) | Changing grid size invalidates ALL existing cell_ids in the database. Every cell ever captured becomes orphaned. |
| `src/lib/geo/index.ts` (latLngToCellId) | Same reason. Cell IDs must be deterministic and consistent forever. |
| `supabase/schema.sql` RLS policies | Removing or weakening policies exposes user data. A missing policy can let any user read/write any row. |
| `src/lib/supabase/server.ts` (service role client) | The service role key bypasses ALL RLS. It's used server-side only. If this key leaks to the frontend, anyone can do anything to your database. |
| `src/app/api/run/stop/route.ts` | This is the most critical endpoint. It handles money-equivalent logic (territory ownership). Bugs here mean unfair gameplay. |

---

## SECTION 1 — PREREQUISITES (STEP 0)

### What You Need Installed

**Node.js (version 18 or higher, recommended 20+)**

Check:
```bash
node --version
```
You should see `v18.x.x` or higher. If you see "command not found" or a version below 18, install Node from https://nodejs.org (use the LTS version).

**npm (comes with Node)**

Check:
```bash
npm --version
```
Should show `9.x.x` or higher. If Node is installed, npm is too.

**Git**

Check:
```bash
git --version
```
Should show `git version 2.x.x`. If missing, install from https://git-scm.com.

### Common Mistakes at This Stage

- **Using an old Node version.** Next.js 14 requires Node 18+. If you have Node 16 or lower, the build will fail with cryptic errors about "digital envelope routines" or "ERR_OSSL_EVP_UNSUPPORTED".
- **Using yarn or pnpm when the project uses npm.** The lockfile is `package-lock.json`. Using a different package manager will create a second lockfile and cause dependency conflicts. Stick with `npm`.
- **Not having write permissions.** On macOS/Linux, if you installed Node via `sudo`, you may get EACCES errors. Fix: use nvm (Node Version Manager) to install Node in your home directory instead.

---

## SECTION 2 — SUPABASE SETUP (STEP 1)

### 2.1 Create a Supabase Project

1. Go to https://supabase.com and sign up (GitHub login works).
2. Click **"New Project"**.
3. Choose your organization (it auto-creates one for personal use).
4. Fill in:
   - **Name:** `terrava` (or anything you want)
   - **Database Password:** Generate a strong one. **Save this password somewhere.** You'll need it if you ever connect directly to Postgres.
   - **Region:** Choose the closest to your users. For India: **Mumbai (ap-south-1)** if available, otherwise Singapore.
5. Click **"Create new project"**. Wait 1-2 minutes for provisioning.

### 2.2 Enable PostGIS

1. In your Supabase dashboard, go to **Database → Extensions** (left sidebar).
2. Search for `postgis`.
3. Click the toggle to enable it. Confirm if prompted.

Alternatively, open the **SQL Editor** and run:
```sql
CREATE EXTENSION IF NOT EXISTS postgis;
```

**Verification:** In SQL Editor, run:
```sql
SELECT PostGIS_Version();
```
You should see a version number like `3.3.x`. If you get an error, PostGIS is not enabled.

### 2.3 Run the Schema

1. Open the **SQL Editor** in your Supabase dashboard.
2. Open the file `supabase/schema.sql` from this repo in a text editor.
3. Copy the **entire** contents.
4. Paste into the SQL Editor.
5. Click **"Run"** (or Cmd/Ctrl+Enter).

**Verification:** Go to **Table Editor** (left sidebar). You should see these tables:
- [ ] profiles
- [ ] runs
- [ ] cells
- [ ] cell_claims
- [ ] activity
- [ ] clubs
- [ ] club_members
- [ ] competitions
- [ ] competition_entries
- [ ] follows

Also check that `competitions` has one row (the auto-seeded current month competition).

### 2.4 Verify RLS is Enabled

Go to **Authentication → Policies** (or **Table Editor → any table → RLS toggle**).

Every table listed above should show RLS as **enabled** (green). The schema.sql enables it with `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`, but verify visually.

**Warning:** If RLS is disabled on a table, any authenticated user can read/write every row in that table. This is a security hole.

### 2.5 Enable Google Auth

1. Go to https://console.cloud.google.com.
2. Create a new project (or use an existing one).
3. Go to **APIs & Services → Credentials**.
4. Click **"Create Credentials" → "OAuth Client ID"**.
5. If prompted, configure the OAuth consent screen first:
   - User type: External
   - App name: TERRAVA
   - Support email: your email
   - Authorized domains: add `supabase.co`
   - Save and continue through the remaining screens
6. Back in Credentials, create an OAuth Client ID:
   - Application type: **Web application**
   - Authorized redirect URIs: Add exactly this:
     ```
     https://<YOUR-PROJECT-REF>.supabase.co/auth/v1/callback
     ```
     Replace `<YOUR-PROJECT-REF>` with your Supabase project reference ID (visible in the URL of your dashboard, e.g., `abcdefghij`).
7. Copy the **Client ID** and **Client Secret**.
8. In Supabase dashboard: **Authentication → Providers → Google**.
9. Enable the toggle.
10. Paste Client ID and Client Secret.
11. Save.

**If something breaks:**
- "redirect_uri_mismatch" error → The redirect URI in Google Console doesn't exactly match. Check for trailing slashes, http vs https, typos.
- "Access blocked: This app's request is invalid" → Your OAuth consent screen is still in "Testing" mode and you haven't added your email as a test user. Go to OAuth consent screen → Test users → Add your email.

### 2.6 Get Your Keys

Go to **Settings → API** in the Supabase dashboard.

| Key | Where to find | What it does |
|-----|---------------|--------------|
| `NEXT_PUBLIC_SUPABASE_URL` | "Project URL" field | The base URL for all Supabase API calls. Public, safe to expose in frontend. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | "anon public" under "Project API keys" | Used by the browser to make authenticated requests. Public, but RLS protects data. |
| `SUPABASE_SERVICE_ROLE_KEY` | "service_role" under "Project API keys" (click "Reveal") | **SECRET. NEVER expose in frontend code.** Bypasses all RLS. Used only in `/api/*` server routes. |

**Warning:** If `SUPABASE_SERVICE_ROLE_KEY` appears in any client-side code, browser network tab, or gets committed to a public repo, your entire database is compromised. Anyone with this key can delete all data.

### Troubleshooting: Supabase

| Symptom | Cause | Fix |
|---------|-------|-----|
| Tables not appearing | Schema SQL had an error | Check the SQL Editor output for red error messages. Fix the specific SQL statement and re-run. |
| "relation does not exist" errors | PostGIS not enabled before running schema | Enable PostGIS extension first, then re-run the schema. If tables already partially exist, you may need to DROP them first. |
| Profile not created on signup | Trigger didn't fire | Check that the `on_auth_user_created` trigger exists: `SELECT * FROM pg_trigger WHERE tgname = 'on_auth_user_created';` |
| "new row violates row-level security policy" | RLS is blocking the operation | The operation you're trying needs a matching policy. Check which policies exist on that table and ensure the user's role (anon/authenticated) is covered. |

---

## SECTION 3 — MAPBOX SETUP (STEP 2)

### 3.1 Create Account

1. Go to https://www.mapbox.com and sign up.
2. After signup, you'll land on your account dashboard.

### 3.2 Get Your Token

1. Go to https://account.mapbox.com/access-tokens/.
2. Your **Default public token** is already created. It starts with `pk.`.
3. Copy this entire token.

This default token has all the permissions you need:
- `styles:read` (load map styles)
- `fonts:read` (load map fonts)
- `datasets:read` (not used but harmless)

You don't need to create a custom token for development.

### 3.3 Where the Token is Used

The token is set as `NEXT_PUBLIC_MAPBOX_TOKEN` in `.env.local`. It's used in `src/components/map/territory-map.tsx`:
```typescript
mapboxgl.accessToken = token;
```

This is a public token. It's safe to expose in the frontend. Mapbox uses URL restrictions (not secret keys) to prevent abuse in production. For development, the default token is fine.

### 3.4 Verify Map Loads

After completing Section 4 (local setup), navigate to `/explore` or `/play`. You should see a dark-themed interactive map centered on your home city.

### 3.5 Common Map Errors

| What you see | What it means |
|--------------|---------------|
| Gray box with "Set NEXT_PUBLIC_MAPBOX_TOKEN..." text | Token not set in `.env.local`. |
| Map loads but shows "Unauthorized" or blank tiles | Token is invalid or expired. Regenerate at mapbox.com. |
| Map loads but no territory cells | This is normal if no runs have been completed yet. Cells only appear after a run captures them. |
| Console error: `mapboxgl.accessToken is not set` | The environment variable isn't reaching the client. Make sure it starts with `NEXT_PUBLIC_`. Restart the dev server after changing `.env.local`. |

---

## SECTION 4 — LOCAL SETUP (STEP 3)

### 4.1 Clone the Repo

```bash
git clone <your-repo-url> terrava
cd terrava
```

### 4.2 Create Environment File

```bash
cp .env.example .env.local
```

### 4.3 Fill In Your Keys

Open `.env.local` in any text editor and replace the placeholder values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghij.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
NEXT_PUBLIC_MAPBOX_TOKEN=pk.eyJ1IjoieW91cnVzZXIiLCJhIjoiY2x...
```

**Checklist:**
- [ ] URL starts with `https://` and ends with `.supabase.co`
- [ ] Anon key starts with `eyJ`
- [ ] Service role key starts with `eyJ` and is DIFFERENT from the anon key
- [ ] Mapbox token starts with `pk.`
- [ ] No trailing spaces or quotes around values
- [ ] File is named `.env.local` (not `.env.local.txt`)

### 4.4 Install Dependencies

```bash
npm install
```

This takes 30-60 seconds. You should see output ending with something like:
```
added 500+ packages, and audited ...
```

If you see red `ERR!` messages about permissions, see Section 1 troubleshooting.

### 4.5 Start the Dev Server

```bash
npm run dev
```

You should see:
```
▲ Next.js 14.x.x
- Local: http://localhost:3000
```

### 4.6 What Success Looks Like

Open http://localhost:3000 in your browser.

- You should be **redirected to `/login`** (because no session exists).
- You should see a dark-themed login page with:
  - TERRAVA logo (green "TERRA" + white "VA")
  - Email and password fields
  - Google sign-in button
  - Link to signup page

If you see this, everything is working. If you see a blank page or error, check the terminal for error messages.

---

## SECTION 5 — FIRST TEST RUN (STEP 4)

### 5.1 Create an Account

1. Click "Sign up" on the login page.
2. Enter your email, password, name, and select a home city (e.g., Bengaluru).
3. Click "Create Account".
4. If email confirmation is enabled in Supabase (default), check your email and click the confirmation link.
5. After confirming, go back to `/login` and sign in.

**Shortcut for development:** In Supabase dashboard, go to **Authentication → Users** and you can manually confirm a user by clicking on them and toggling "Email confirmed".

Alternatively, disable email confirmation: **Authentication → Settings → uncheck "Enable email confirmations"**.

### 5.2 Set Home City

1. After login, navigate to the **Me** tab (rightmost bottom tab).
2. Click the settings gear icon.
3. Select your home city from the dropdown.
4. Click Save.

### 5.3 Simulate a Run

1. Go to the **Run** tab (leftmost bottom tab, labeled "Run").
2. Click the **"Simulate"** button in the top-right.
3. In the dialog:
   - Select a city (e.g., Bengaluru).
   - Select a distance (start with 2 km).
4. Click **"Start Simulated Run"**.
5. Wait a moment. A completion dialog should appear with:
   - Distance covered
   - Duration
   - Pace
   - Cells captured (should be > 0)
   - XP gained (should be > 0)

### 5.4 Verify Everything Worked

**In the app:**
- [ ] Navigate to **Explore** tab → you should see green cells on the map near the city you simulated.
- [ ] Navigate to **Me** tab → stats should show total km, total runs, cells owned.
- [ ] Navigate to **Feed** tab → you should see a "run_completed" activity entry.
- [ ] Navigate to **Me** tab → XP and level should have increased.

**In Supabase (database verification):**

Go to **Table Editor** in your Supabase dashboard and check:

| Table | What to look for |
|-------|-----------------|
| `runs` | One row with your run data (distance, duration, path JSON array) |
| `cells` | Multiple rows with your user ID as `owner_id` and polygon geometry in `geom` |
| `cell_claims` | May have rows if any cells were contested (unlikely on first run) |
| `activity` | One or more rows: `run_completed`, possibly `level_up` |
| `profiles` | Your profile row should show updated `xp` and `level` values |

### 5.5 If Something Went Wrong

| Symptom | Check |
|---------|-------|
| "Unauthorized" error in browser console | Your Supabase session expired or never started. Sign out and sign back in. Check that `.env.local` has correct keys. |
| Run completes but 0 cells captured | Check browser console for errors from `/api/run/stop`. The service role key may be wrong. |
| Cells in DB but not visible on map | Check that `/api/cells` returns data. Navigate to Explore, zoom in to the simulated city. Cells only render at zoom level 13+. |

---

## SECTION 6 — HOW TERRITORY ACTUALLY WORKS (CRITICAL)

### The Grid, in Simple Terms

Imagine laying a sheet of graph paper over all of India. Each square on the paper is approximately 100 meters x 100 meters. Every square has a unique address based on which row and column it's in.

In code:
- The row number = `floor(latitude / 0.0009)`
- The column number = `floor(longitude / 0.0009)`
- The cell ID = `cell_{row}_{column}`

For example, a point at latitude 12.9716, longitude 77.5946 (central Bengaluru):
- Row = floor(12.9716 / 0.0009) = floor(14413) = 14413
- Column = floor(77.5946 / 0.0009) = floor(86216) = 86216
- Cell ID = `cell_14413_86216`

This is **deterministic**: the same GPS coordinate always produces the same cell ID. No pre-computation needed. No database lookup to find which cell a point belongs to.

### Why 0.0009 Degrees?

At India's average latitude (~15°N):
- 1 degree of latitude = ~111,320 meters
- 0.0009 degrees of latitude = ~100.2 meters
- 1 degree of longitude = ~107,550 meters (varies with latitude)
- 0.0009 degrees of longitude = ~96.8 meters

So each cell is roughly 100m x 97m. Close enough for a game.

### Cell ID → Polygon

To draw a cell on the map, we reverse the ID to get four corners:

```
South edge = row * 0.0009
West edge  = column * 0.0009
North edge = south + 0.0009
East edge  = west + 0.0009
```

These four corners form the polygon displayed on the map.

### Claim vs. Contest vs. Steal

**Claim (immediate):**
The cell has no owner. The runner who touches it first owns it. Simple.

**Contest (in progress):**
The cell is owned by someone else. When you run through it, a `cell_claims` record is created for today's date. If a record already exists for today, its `touches` count increments (but this doesn't matter for ownership — only distinct days matter).

**Steal (3-day rule):**
When the API processes a contested cell, it counts how many distinct `claim_date` values exist for that cell+user pair. If the count reaches 3, ownership transfers.

**Why 3 days?** This prevents drive-by stealing. You have to intentionally run through someone's territory on three separate days, which means you're a regular runner in that area, not just passing through once.

### Where Bugs Usually Happen

1. **Cell ID drift.** If you ever change `LAT_STEP` or `LNG_STEP`, every existing cell_id in the database becomes invalid. The app will create new cells with different IDs for the same physical locations. Old cells become ghost data.

2. **Race conditions on cell ownership.** If two runners finish a run at the exact same moment and both touch the same unowned cell, both API calls may try to INSERT the cell. The second insert will fail (primary key conflict). The current code doesn't handle this gracefully — one runner's run may partially fail. For an MVP, this is acceptable. For production, use `INSERT ... ON CONFLICT` or database transactions.

3. **Claim date timezone issues.** `CURRENT_DATE` in Postgres uses the database's timezone (UTC by default). The app also uses `new Date().toISOString().split("T")[0]` which is UTC. This is consistent. But if you later add timezone support, make sure claim dates are always calculated the same way, or a user could get 2 claims in what they perceive as 1 day.

4. **Path interpolation gaps.** The `cellsTouchedByPath` function interpolates between GPS points every ~50 meters. If GPS accuracy is poor (e.g., indoors), the path may show the runner teleporting, creating cells in unexpected locations.

---

## SECTION 7 — SAFE CUSTOMIZATION GUIDE

### Things You Can Safely Change

**Colors** (`tailwind.config.ts` and `src/app/globals.css`):
Change the `terra` color palette or the CSS custom properties. These are purely visual and affect nothing else.

**Copy/Text** (any `page.tsx` or component):
Change button labels, page titles, descriptions. No functional impact.

**City List** (`src/lib/geo/cities.ts`):
Add or remove cities. Each city needs a `name`, `center` (lat/lng), and `bbox` (bounding box). The bounding box is used for city-scoped leaderboards. Format:
```typescript
{
  name: "Mysuru",
  center: { lat: 12.2958, lng: 76.6394 },
  bbox: { south: 12.2, west: 76.55, north: 12.4, east: 76.75 },
}
```

**XP values** (`src/app/api/run/stop/route.ts`):
Change `10` (per km), `2` (per cell), `5` (per steal). These are hardcoded in the run stop handler. Search for `xpGained +=`.

**Level thresholds** (`src/lib/utils.ts`, function `xpForLevel`):
Currently `level * 100`. Change the formula if you want faster or slower progression.

**Training plans** (`src/lib/training.ts`):
Fully customizable. Change distances, day types, descriptions.

**Steal threshold** (`src/app/api/run/stop/route.ts`):
Currently `count >= 3`. Change `3` to any number. Higher = harder to steal. Search for `count >= 3`.

### Things You Should NOT Change Casually

**Grid constants** (`LAT_STEP`, `LNG_STEP`):
Changing these invalidates all existing cells. If you must change them, you need a migration strategy: delete all cells and cell_claims, or write a migration script that re-maps old cell IDs to new ones.

**Cell ID format** (`latLngToCellId`):
Same as above. The cell_id is the primary key in the database.

**RLS policies** (`supabase/schema.sql`):
Weakening policies (e.g., removing `USING` clauses) exposes data. Strengthening is fine. If you change policies, test thoroughly with both authenticated and anonymous requests.

**The service role client** (`createServiceRoleClient`):
Don't move this to client-side code. Don't import it in any file under `src/app/(main)/` or `src/components/`. It should only appear in `src/app/api/` files.

**Supabase auth trigger** (`handle_new_user`):
This function creates a profile when a user signs up. If it breaks, new users will sign up but have no profile, causing cascading errors everywhere.

---

## SECTION 8 — DEBUGGING PLAYBOOK

### Problem: App Won't Start

**Symptom:** `npm run dev` shows an error immediately.

**Check 1: Missing .env.local**
```bash
ls -la .env.local
```
If the file doesn't exist, create it from `.env.example`.

**Check 2: Missing node_modules**
```bash
ls node_modules/.package-lock.json
```
If missing, run `npm install`.

**Check 3: Wrong Node version**
```bash
node --version
```
Must be 18+.

**Check 4: Port in use**
If you see "EADDRINUSE", another process is using port 3000.
```bash
npx kill-port 3000
```
Or start on a different port:
```bash
npm run dev -- -p 3001
```

---

### Problem: Map Not Loading

**Symptom:** Gray rectangle where the map should be, or "Set NEXT_PUBLIC_MAPBOX_TOKEN" message.

**Fix 1:** Check `.env.local` has `NEXT_PUBLIC_MAPBOX_TOKEN=pk.ey...`

**Fix 2:** Restart the dev server. Environment variable changes require a restart.

**Fix 3:** Open browser dev tools → Network tab → look for requests to `api.mapbox.com`. If they return 401, your token is invalid.

**Fix 4:** Check that the token starts with `pk.` (public token). Secret tokens (`sk.`) don't work in the browser.

---

### Problem: Runs Not Saving

**Symptom:** You complete a simulated run and either get an error dialog or nothing happens.

**Check 1:** Open browser dev tools → Network tab → find the POST to `/api/run/stop` → check the response.

| Response | Meaning |
|----------|---------|
| 401 Unauthorized | Session expired. Sign out and back in. |
| 500 Internal Server Error | Check the terminal where `npm run dev` is running for error details. |
| "Failed to save run" | Usually a Supabase connection issue. Verify `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. |

**Check 2:** In the terminal, look for `Run insert error:` or similar console.error output.

**Check 3:** Go to Supabase → Table Editor → `runs` and check if the row was partially created.

---

### Problem: Territory Not Showing on Map

**Symptom:** Runs save successfully but no colored cells appear on the Explore or Play map.

**Check 1:** Zoom in. Cells only render at zoom level 13 or higher (roughly city-block level). At wider zoom levels, the API returns empty results to avoid overloading.

**Check 2:** Navigate to the correct city. If you simulated a run in Bengaluru but your map is showing Delhi, you won't see cells.

**Check 3:** Open browser dev tools → Network tab → look for GET requests to `/api/cells?bbox=...`. Check the response. If `cells` array is empty, either:
- No cells exist in that area.
- The bbox doesn't overlap with where cells were created.

**Check 4:** In Supabase, run:
```sql
SELECT cell_id, owner_id FROM cells LIMIT 10;
```
If cells exist but the API doesn't return them, the bbox calculation or cell ID matching may be off.

---

### Problem: Supabase Permission Errors

**Symptom:** "new row violates row-level security policy" in the terminal or Supabase logs.

This means an operation is hitting RLS and being rejected.

**If it's a server-side API route:** Make sure the route is using `createServiceRoleClient()` (which bypasses RLS) for INSERT/UPDATE operations, not `createServerSupabase()` (which respects RLS).

**If it's a client-side operation:** The operation is running as the authenticated user. Check that a matching policy exists. For example, if a user tries to read another user's private profile, the policy blocks it — this is correct behavior.

**Quick diagnosis query in Supabase SQL Editor:**
```sql
SELECT tablename, policyname, cmd, qual
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename;
```
This shows all RLS policies. Look for gaps — a table with SELECT policies but no INSERT policy means no one can insert (except service role).

---

## SECTION 9 — ITERATION ROADMAP (NEXT 30–60 DAYS)

### Week 1-2: Stability & Polish

1. **Add error boundaries.** Currently, if a component throws, the whole page crashes. Add React error boundaries around the map and key sections.
2. **Handle offline gracefully.** Show a banner when the user loses internet mid-run.
3. **Add loading states to all pages.** Some pages (clubs, compete) may flash blank before data loads.
4. **Fix GPS accuracy filtering.** Discard GPS points with accuracy > 30m to prevent phantom territory claims.

### Week 2-3: Performance

5. **Batch cell processing.** The current `/api/run/stop` processes cells one-by-one with individual DB queries. For a 10km run touching 200+ cells, this is slow. Batch into fewer queries using `INSERT ... ON CONFLICT` and `WHERE cell_id IN (...)`.
6. **Cache leaderboard data.** The leaderboard recalculates from scratch on every request. Add a materialized view or cache layer (even a 5-minute TTL helps).
7. **Debounce map cell fetches.** The map fetches cells on every `moveend` event. If the user is panning rapidly, this creates dozens of requests. Add a 300ms debounce.

### Week 3-4: UX Improvements

8. **Run history page.** Users can see past runs with their path on a map.
9. **Real-time cell updates.** Use Supabase Realtime subscriptions so the Explore map updates when other runners capture territory nearby.
10. **Push notifications.** "Someone stole your cell in Koramangala!"
11. **Share run to social media.** Generate an image of the run path + stats.

### Week 4-6: Feature Expansion

12. **Heatmaps.** Show territory density as a heatmap layer in addition to individual cells.
13. **Club challenges.** Club vs. club territory wars.
14. **Streak system.** Run X days in a row for bonus XP.
15. **Achievement system.** Beyond basic badges — "Run in 5 different cities", "Steal 50 cells", etc.

### Week 6-8: Monetization Prep

16. **Premium tier design.** What goes behind a paywall? Ideas: advanced stats, training plan customization, priority in competitions, cosmetic map themes.
17. **Sponsored competitions.** Partner with running brands for monthly competitions with real prizes.
18. **Analytics integration.** Add PostHog or Mixpanel to understand user behavior, retention, and drop-off points.

---

## SECTION 10 — PRODUCTION READINESS CHECKLIST

### Environment Variables

- [ ] `.env.local` is in `.gitignore` (it is by default).
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is NEVER in any client-side file or NEXT_PUBLIC_ variable.
- [ ] For deployment (Vercel, etc.), all 4 env vars are set in the hosting provider's dashboard.
- [ ] Mapbox token has URL restrictions set for your production domain.

### Security

- [ ] RLS is enabled on ALL tables (re-verify after any schema changes).
- [ ] The service role client is only used in `src/app/api/` files.
- [ ] No SQL injection risk — all queries use Supabase client (parameterized).
- [ ] No XSS risk — React auto-escapes output. Don't use `dangerouslySetInnerHTML`.
- [ ] Authentication middleware protects all `(main)` routes.
- [ ] Google OAuth redirect URI is locked to your domain.

### Rate Limiting

The current app has no rate limiting. For production:
- [ ] Add rate limiting to `/api/run/stop` (prevent someone from submitting 1000 fake runs).
- [ ] Add rate limiting to `/api/clubs/create` (prevent club name squatting).
- [ ] Consider Supabase's built-in rate limits or use Vercel's edge middleware.

### Data Backups

- [ ] Enable Supabase's Point-in-Time Recovery (PITR) — available on Pro plan.
- [ ] Alternatively, set up daily `pg_dump` via Supabase CLI or a cron job.
- [ ] Test restore procedure at least once before you need it.

### Analytics

- [ ] Add a basic analytics tool (PostHog, Mixpanel, or even just Vercel Analytics).
- [ ] Track key events: signup, first run, simulated run, cell captured, club joined.
- [ ] Track retention: daily/weekly active users.

### Monitoring

- [ ] Set up error tracking (Sentry) for both client and server errors.
- [ ] Monitor Supabase database usage (connections, storage, egress) — free tier has limits.
- [ ] Monitor Mapbox usage — free tier is 50,000 map loads/month.

### Legal / Branding

- [ ] **Do NOT copy INTVL's branding, UI patterns, or marketing copy.** TERRAVA is inspired by the concept of territory running, but must be its own brand. Avoid using INTVL screenshots, their specific color scheme, or their exact feature names.
- [ ] Add a Terms of Service and Privacy Policy before launching publicly (required for Google OAuth, app stores, and GDPR/India's DPDPA).
- [ ] Check that "TERRAVA" is not trademarked in your jurisdiction. Search the Indian Trademark Registry (ipindiaonline.gov.in).
- [ ] Add cookie consent banner if you deploy in regions requiring it (EU users).

### Performance Targets

For production, aim for:
- [ ] Login → map visible: < 3 seconds
- [ ] Run stop → summary dialog: < 5 seconds (even for 10km runs)
- [ ] Leaderboard load: < 2 seconds
- [ ] Map pan → cells rendered: < 1 second

If you're not hitting these, the batch processing and caching improvements in Section 9 are your first priorities.

---

## Final Note

This document is a living reference. As you build and learn, update it. When you fix a bug, add it to the debugging playbook. When you change a feature, update the relevant section. Future-you (and any teammates you onboard later) will thank present-you.

You now have everything you need to go from zero to a running app to confident iteration. Ship it.
