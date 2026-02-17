-- TERRAVA Database Schema
-- Run this in Supabase SQL Editor after enabling PostGIS extension

-- Enable PostGIS
CREATE EXTENSION IF NOT EXISTS postgis;

-- ============================================================
-- PROFILES
-- ============================================================
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  avatar_url text,
  home_city text NOT NULL DEFAULT 'Bengaluru',
  is_public boolean NOT NULL DEFAULT true,
  xp integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  USING (is_public = true OR id = auth.uid());

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture', '')
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- RUNS
-- ============================================================
CREATE TABLE public.runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  distance_km numeric(10,3) NOT NULL DEFAULT 0,
  duration_sec integer NOT NULL DEFAULT 0,
  avg_pace_sec_per_km integer NOT NULL DEFAULT 0,
  path jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own runs"
  ON public.runs FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Public runs are viewable"
  ON public.runs FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = runs.user_id AND is_public = true)
  );

CREATE POLICY "Service role can insert runs"
  ON public.runs FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update runs"
  ON public.runs FOR UPDATE
  USING (true);

CREATE INDEX idx_runs_user_id ON public.runs(user_id);
CREATE INDEX idx_runs_created_at ON public.runs(created_at DESC);

-- ============================================================
-- CELLS (Territory Grid)
-- ============================================================
CREATE TABLE public.cells (
  cell_id text PRIMARY KEY,
  geom geometry(POLYGON, 4326) NOT NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  owned_since timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cells ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read cells"
  ON public.cells FOR SELECT
  USING (true);

CREATE POLICY "Service role can insert cells"
  ON public.cells FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update cells"
  ON public.cells FOR UPDATE
  USING (true);

CREATE INDEX idx_cells_geom ON public.cells USING GIST(geom);
CREATE INDEX idx_cells_owner_id ON public.cells(owner_id);

-- ============================================================
-- CELL CLAIMS
-- ============================================================
CREATE TABLE public.cell_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cell_id text NOT NULL REFERENCES public.cells(cell_id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  claim_date date NOT NULL DEFAULT CURRENT_DATE,
  touches integer NOT NULL DEFAULT 1,
  UNIQUE(cell_id, user_id, claim_date)
);

ALTER TABLE public.cell_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own claims"
  ON public.cell_claims FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Service role can insert claims"
  ON public.cell_claims FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Service role can update claims"
  ON public.cell_claims FOR UPDATE
  USING (true);

CREATE INDEX idx_cell_claims_cell_user ON public.cell_claims(cell_id, user_id);

-- ============================================================
-- ACTIVITY FEED
-- ============================================================
CREATE TABLE public.activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.activity ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public activities are viewable"
  ON public.activity FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = activity.user_id AND is_public = true)
    OR user_id = auth.uid()
  );

CREATE POLICY "Service role can insert activity"
  ON public.activity FOR INSERT
  WITH CHECK (true);

CREATE INDEX idx_activity_user_id ON public.activity(user_id);
CREATE INDEX idx_activity_created_at ON public.activity(created_at DESC);

-- ============================================================
-- CLUBS (CREWS)
-- ============================================================
CREATE TABLE public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  city text NOT NULL DEFAULT 'Bengaluru',
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view clubs"
  ON public.clubs FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create clubs"
  ON public.clubs FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Club owners can update"
  ON public.clubs FOR UPDATE
  USING (auth.uid() = owner_id);

-- ============================================================
-- CLUB MEMBERS
-- ============================================================
CREATE TABLE public.club_members (
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);

ALTER TABLE public.club_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view club members"
  ON public.club_members FOR SELECT
  USING (true);

CREATE POLICY "Service role can insert members"
  ON public.club_members FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Members can leave"
  ON public.club_members FOR DELETE
  USING (user_id = auth.uid());

-- ============================================================
-- COMPETITIONS
-- ============================================================
CREATE TABLE public.competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  month text NOT NULL, -- YYYY-MM format
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view competitions"
  ON public.competitions FOR SELECT
  USING (true);

CREATE POLICY "Service role can manage competitions"
  ON public.competitions FOR INSERT
  WITH CHECK (true);

-- ============================================================
-- COMPETITION ENTRIES
-- ============================================================
CREATE TABLE public.competition_entries (
  competition_id uuid NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (competition_id, user_id)
);

ALTER TABLE public.competition_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view entries"
  ON public.competition_entries FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can enter"
  ON public.competition_entries FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- ============================================================
-- FOLLOWS
-- ============================================================
CREATE TABLE public.follows (
  follower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can see follows"
  ON public.follows FOR SELECT
  USING (true);

CREATE POLICY "Users can follow"
  ON public.follows FOR INSERT
  WITH CHECK (follower_id = auth.uid());

CREATE POLICY "Users can unfollow"
  ON public.follows FOR DELETE
  USING (follower_id = auth.uid());

CREATE INDEX idx_follows_follower ON public.follows(follower_id);
CREATE INDEX idx_follows_following ON public.follows(following_id);

-- ============================================================
-- Seed: Insert current month competition
-- ============================================================
INSERT INTO public.competitions (title, month, starts_at, ends_at)
VALUES (
  'Monthly Territory War - ' || to_char(now(), 'Month YYYY'),
  to_char(now(), 'YYYY-MM'),
  date_trunc('month', now()),
  date_trunc('month', now()) + interval '1 month' - interval '1 second'
);
