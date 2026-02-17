# TERRAVA - Territory Running App for India

Run. Capture. Conquer. TERRAVA is a territory-based running game where runners claim 100m x 100m grid cells by running through them. Compete with other runners in your city, steal territory, and climb the leaderboards.

## Tech Stack

- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Framer Motion
- **Backend:** Supabase (Auth, Postgres + PostGIS, Row Level Security)
- **Maps:** Mapbox GL JS (dark style)
- **Grid System:** Deterministic lat/lng grid (~100m x 100m cells)

## Features

- Email + Google OAuth authentication
- Live GPS run tracking with start/pause/stop
- Desktop "Simulate Run" fallback (no GPS needed)
- Territory map with colored grid cells (green = yours, red = others)
- Territory ownership with 3-day steal mechanic
- Activity feed
- City & global leaderboards (territory, distance, runs)
- Clubs (crews) with club stats
- Monthly competitions
- XP/Level progression system with badges
- Training plan generator (beginner/intermediate/advanced)
- Mobile-first dark UI

## Setup

### 1. Supabase Project

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to **Settings > Database > Extensions** and enable **PostGIS**
3. Go to **SQL Editor** and paste the contents of `supabase/schema.sql`, then run it
4. Go to **Settings > API** and copy:
   - Project URL -> `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key -> `SUPABASE_SERVICE_ROLE_KEY`

### 2. Google OAuth (Optional)

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create OAuth 2.0 credentials
3. Set authorized redirect URI: `https://<your-supabase-project>.supabase.co/auth/v1/callback`
4. In Supabase dashboard: **Authentication > Providers > Google** -> enable and paste Client ID + Secret

### 3. Mapbox Token

1. Create an account at [mapbox.com](https://www.mapbox.com)
2. Copy your default public token -> `NEXT_PUBLIC_MAPBOX_TOKEN`

### 4. Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local` with your values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_MAPBOX_TOKEN=pk.your-mapbox-token
```

### 5. Install & Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Grid System

TERRAVA uses a deterministic latitude/longitude grid to divide the map into ~100m x 100m cells.

- **LAT_STEP:** 0.0009 degrees (~100m)
- **LNG_STEP:** 0.0009 degrees (~97-100m at Indian latitudes)
- **Cell ID format:** `cell_{latIdx}_{lngIdx}` where indices = `floor(coordinate / step)`

This avoids the need for a pre-seeded cell database. Cells are created on-demand when a runner first touches them.

## Territory Ownership Rules

1. **Unclaimed cell:** Runner claims it immediately on first touch
2. **Owned by another runner:** Cell becomes "contested"
3. **Steal mechanic:** If a runner touches an opponent's cell on **3 different days**, they steal ownership
4. Claims are tracked per cell, per user, per date

## XP System

| Action | XP |
|--------|-----|
| Running | 10 per km |
| Capturing new cell | 2 per cell |
| Stealing a cell | 5 per steal |

Level thresholds: Level N requires N * 100 XP to reach Level N+1.

## Supported Cities

Hyderabad, Bengaluru, Mumbai, Delhi, Chennai, Kolkata, Pune, Ahmedabad, Jaipur, Lucknow, Chandigarh, Kochi, Goa, Indore, Coimbatore.

## Project Structure

```
src/
  app/
    (auth)/         # Login, Signup, OAuth callback
    (main)/         # Protected app pages
      play/         # Run recorder
      explore/      # Territory map
      feed/         # Activity feed
      compete/      # Competitions + leaderboards
      me/           # Profile
      vault/        # XP, levels, badges
      training/     # Training plans
      clubs/        # Clubs (crews)
      leaderboard/  # Full leaderboard
    api/
      run/stop/     # Save run + compute cells
      cells/        # Fetch cells by bbox
      leaderboard/  # Leaderboard data
      clubs/        # Create/join clubs
      competitions/ # Competition CRUD
      profile/      # Profile updates
  components/
    ui/             # shadcn/ui components
    map/            # Territory map component
    layout/         # Bottom navigation
  hooks/            # useAuth, useGeolocation
  lib/
    geo/            # Grid math, haversine, cities
    supabase/       # Client/server/middleware
    training.ts     # Training plan generator
    utils.ts        # Formatting utilities
  types/            # TypeScript interfaces
supabase/
  schema.sql        # Full database schema with RLS
```
